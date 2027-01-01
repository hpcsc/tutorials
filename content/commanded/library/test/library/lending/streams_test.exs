defmodule Library.Lending.StreamsTest do
  use Library.AppCase

  import Commanded.Assertions.EventAssertions

  alias Commanded.EventStore
  alias Commanded.EventStore.EventData
  alias Library.App
  alias Library.Lending.{AddBook, Book, BookLent, LendBook, LoanCancelled, RegisterMember}

  defp events(stream), do: App |> EventStore.stream_forward(stream) |> Enum.map(& &1.data)

  defp types(stream),
    do: stream |> events() |> Enum.map(&(&1.__struct__ |> Module.split() |> List.last()))

  defp lend(title, member_id) do
    book_id = Ecto.UUID.generate()
    :ok = App.dispatch(%AddBook{book_id: book_id, title: title})

    :ok =
      App.dispatch(%LendBook{
        book_id: book_id,
        loan_id: Ecto.UUID.generate(),
        member_id: member_id
      })

    book_id
  end

  test "a refused loan stays in the streams of the member and of the book" do
    member_id = Ecto.UUID.generate()
    :ok = App.dispatch(%RegisterMember{member_id: member_id, name: "Ada"})

    for title <- ["Dune", "Emma", "Ulysses"], do: lend(title, member_id)
    book_id = lend("Middlemarch", member_id)

    assert_receive_event(App, LoanCancelled, fn event -> assert event.book_id == book_id end)

    assert types("book-" <> book_id) == ["BookAdded", "BookLent", "LoanCancelled"]

    assert types("member-" <> member_id) == [
             "MemberRegistered",
             "LoanRecorded",
             "LoanRecorded",
             "LoanRecorded",
             "LoanRefused"
           ]
  end

  test "a command runs again when another writer appended to the stream first" do
    book_id = Ecto.UUID.generate()
    stream = "book-" <> book_id
    :ok = App.dispatch(%AddBook{book_id: book_id, title: "Dune"})

    aggregate = Commanded.Registration.whereis_name(App, {App, Book, stream})
    :ok = :sys.suspend(aggregate)

    to_ben = %LendBook{book_id: book_id, loan_id: "loan-of-ben", member_id: Ecto.UUID.generate()}
    dispatch = Task.async(fn -> App.dispatch(to_ben) end)
    Process.sleep(100)

    to_ada = %BookLent{book_id: book_id, loan_id: "loan-of-ada", member_id: Ecto.UUID.generate()}

    :ok =
      EventStore.append_to_stream(App, stream, 1, [
        %EventData{
          event_type: "Elixir.Library.Lending.BookLent",
          data: to_ada,
          metadata: %{},
          causation_id: Ecto.UUID.generate(),
          correlation_id: Ecto.UUID.generate()
        }
      ])

    :ok = :sys.resume(aggregate)

    assert Task.await(dispatch) == {:error, :book_already_lent}
    assert types(stream) |> Enum.take(2) == ["BookAdded", "BookLent"]
    assert %BookLent{loan_id: "loan-of-ada"} = stream |> events() |> Enum.at(1)
  end
end
