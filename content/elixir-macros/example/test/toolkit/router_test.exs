defmodule Toolkit.RouterTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  alias Lending.{Book, BookLent, LendBook, ReturnBook}

  test "the router lists its routes in the order of the route lines" do
    assert Lending.Router.__routes__() == [{LendBook, Book}, {ReturnBook, Book}]
  end

  test "dispatch calls execute/2 of the aggregate for the command" do
    command = %LendBook{book_id: "b1", loan_id: "L1"}

    assert Lending.Router.dispatch(command, Book.init()) ==
             %BookLent{book_id: "b1", loan_id: "L1"}
  end

  test "dispatch rejects a command without a route" do
    assert Lending.Router.dispatch(%URI{}, Book.init()) == {:error, :unregistered_command}
  end

  test "the router that a person wrote by hand gives the same results" do
    for command <- [%LendBook{book_id: "b1", loan_id: "L1"}, %ReturnBook{book_id: "b1"}, %URI{}],
        state <- [%Book{}, %Book{book_id: "b1", loan_id: "L1"}] do
      assert Lending.ManualRouter.dispatch(command, state) ==
               Lending.Router.dispatch(command, state)
    end
  end

  test "the three macros of the text make a router without the check" do
    text = File.read!(Path.expand("../../../index.md", __DIR__))

    macros =
      for start <- ["route(command", "__using__(_opts) do\n  quote", "__before_compile__(env)"] do
        [[code]] =
          Regex.scan(
            Regex.compile!("```elixir\n(defmacro " <> Regex.escape(start) <> ".*?\n)```", "s"),
            text,
            capture: :all_but_first
          )
          |> Enum.take(1)

        code
      end

    code = """
    defmodule Small.Router do
    #{macros |> Enum.join("\n") |> String.replace("Toolkit.Router", "Small.Router")}
    end

    defmodule Small.Lending do
      use Small.Router

      route Lending.LendBook, to: Lending.Book
      route Lending.ReturnBook, to: Lending.Book
    end
    """

    Code.compile_string(code)
    router = Module.concat([Small.Lending])
    command = %LendBook{book_id: "b1", loan_id: "L1"}

    assert router.__routes__() == [{LendBook, Book}, {ReturnBook, Book}]
    assert router.dispatch(command, %Book{}) == %BookLent{book_id: "b1", loan_id: "L1"}
    assert router.dispatch(%URI{}, %Book{}) == {:error, :unregistered_command}
  end

  test "a router that writes each clause at its line refuses each command" do
    code =
      "../../lib/lending/router.ex"
      |> Path.expand(__DIR__)
      |> File.read!()
      |> String.replace("defmodule Lending.Router", "defmodule Direct.Router")
      |> String.replace("use Toolkit.Router", "use Toolkit.DirectRouter")

    warning = capture_io(:stderr, fn -> Code.compile_string(code) end)
    command = %LendBook{book_id: "b1", loan_id: "L1"}

    assert warning =~
             "this clause for dispatch/2 cannot match because a previous clause at line 2 always matches"

    assert Module.concat([Direct.Router]).dispatch(command, %{}) ==
             {:error, :unregistered_command}
  end

  test "a second route for the same command stops the compile" do
    code = """
    defmodule Duplicate.Router do
      use Toolkit.Router

      route Lending.LendBook, to: Lending.Book
      route Lending.LendBook, to: Lending.Book
    end
    """

    assert_raise ArgumentError, "Lending.LendBook has more than one route", fn ->
      Code.compile_string(code)
    end
  end
end
