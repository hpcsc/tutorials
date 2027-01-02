defmodule Library.MistakesTest do
  use Library.AppCase

  import ExUnit.CaptureLog

  alias Commanded.EventStore
  alias Commanded.EventStore.EventData
  alias Library.{AddBook, App, LendBook, LoanRecorded, LoanRefused, RegisterMember}

  @text "../../../index.md" |> Path.expand(__DIR__) |> File.read!()
  @books ["dune", "emma", "ulysses", "middlemarch", "persuasion"]

  defp block(start) do
    [_before, block] = String.split(@text, "```elixir\n" <> start, parts: 2)
    start <> (block |> String.split("```") |> hd())
  end

  describe "a message from execute/2" do
    setup do
      Application.put_env(:library, Early.App,
        event_store: [adapter: EventStore.Adapters.InMemory]
      )

      Code.compile_string("""
      defmodule Early.AddBook, do: defstruct([:book_id])
      defmodule Early.LendBook, do: defstruct([:book_id, :member_id])
      defmodule Early.BookAdded, do: defstruct([:book_id])
      defmodule Early.BookLent, do: defstruct([:book_id, :member_id])

      defmodule Early.Book do
        alias Early.{AddBook, Book, BookAdded, BookLent, LendBook}

        defstruct [:book_id, :member_id]

        def execute(%Book{book_id: nil}, %AddBook{} = command) do
          %BookAdded{book_id: command.book_id}
        end

        #{block("require Logger")}

        def execute(%Book{}, %LendBook{}), do: {:error, :book_already_lent}

        def apply(book, %BookAdded{} = event), do: %{book | book_id: event.book_id}
        def apply(book, %BookLent{} = event), do: %{book | member_id: event.member_id}
      end

      defmodule Early.Router do
        use Commanded.Commands.Router
        dispatch [Early.AddBook, Early.LendBook], to: Early.Book, identity: :book_id
      end

      defmodule Early.App do
        use Commanded.Application, otp_app: :library
        router Early.Router
      end
      """)

      level = Logger.level()
      Logger.configure(level: :info)
      on_exit(fn -> Logger.configure(level: level) end)

      start_supervised!(Early.App)
      :ok
    end

    test "goes to two members when two nodes lend one book at the same time" do
      :ok = dispatch(Early.AddBook, book_id: "dune")

      log =
        capture_log(fn ->
          process =
            Commanded.Registration.whereis_name(Early.App, {Early.App, Early.Book, "dune"})

          :ok = :sys.suspend(process)

          to_ben =
            Task.async(fn -> dispatch(Early.LendBook, book_id: "dune", member_id: "ben") end)

          Process.sleep(100)
          lend_to_ada_on_another_node()
          :ok = :sys.resume(process)

          assert Task.await(to_ben) == {:error, :book_already_lent}
        end)

      for member <- ["ada", "ben"] do
        line = "[info] To #{member}: you borrowed the book dune"
        assert log =~ line
        assert @text =~ line
      end

      lent = Early.App |> EventStore.stream_forward("dune") |> Enum.drop(1)
      assert [%{data: %{member_id: "ada"}}] = lent
    end
  end

  defp dispatch(command, fields), do: command |> struct!(fields) |> Early.App.dispatch()

  defp lend_to_ada_on_another_node do
    state = struct!(Early.Book, book_id: "dune")
    event = Early.Book.execute(state, struct!(Early.LendBook, book_id: "dune", member_id: "ada"))

    :ok =
      EventStore.append_to_stream(Early.App, "dune", 1, [
        %EventData{
          event_type: "Elixir.Early.BookLent",
          data: event,
          metadata: %{},
          causation_id: Ecto.UUID.generate(),
          correlation_id: Ecto.UUID.generate()
        }
      ])
  end

  describe "five requests for one member at the same time" do
    setup do
      for id <- @books do
        :ok = App.dispatch(%AddBook{book_id: id, title: id}, consistency: :strong)
      end

      :ok
    end

    test "all get a book when the caller counts the loans in the read model" do
      stop_child("LoanProcess")
      projector = child("CatalogProjector")
      :ok = :sys.suspend(projector)

      [requests, expected] = "[\"dune\", \"emma\"" |> block() |> String.split("#=> ")

      code = """
      alias Library.{App, CatalogEntry, LendBook, Repo}
      #{block("import Ecto.Query\n\nlend =")}
      #{requests}
      """

      assert {[:ok, :ok, :ok, :ok, :ok] = result, _binding} = Code.eval_string(code)
      assert inspect(result) == String.trim(expected)

      :ok = :sys.resume(projector)
    end

    test "get three loans when the member aggregate decides" do
      :ok = App.dispatch(%RegisterMember{member_id: "ada", name: "Ada"})

      @books
      |> Enum.map(fn id ->
        command = %LendBook{book_id: id, loan_id: "loan-of-" <> id, member_id: "ada"}
        Task.async(fn -> App.dispatch(command) end)
      end)
      |> Task.await_many()

      assert answers_of_the_member(5) == %{LoanRecorded => 3, LoanRefused => 2}
    end
  end

  defp answers_of_the_member(number) do
    answers =
      for %{data: %answer{}} when answer in [LoanRecorded, LoanRefused] <-
            EventStore.stream_forward(App, "member-ada"),
          do: answer

    if length(answers) < number do
      Process.sleep(10)
      answers_of_the_member(number)
    else
      Enum.frequencies(answers)
    end
  end

  defp child(name) do
    {_id, process, _type, _modules} = find_child(name)
    process
  end

  defp stop_child(name) do
    {id, _process, _type, _modules} = find_child(name)
    :ok = Supervisor.terminate_child(Library.Supervisor, id)
  end

  defp find_child(name) do
    Library.Supervisor
    |> Supervisor.which_children()
    |> Enum.find(fn {id, _process, _type, _modules} -> inspect(id) =~ name end)
  end
end
