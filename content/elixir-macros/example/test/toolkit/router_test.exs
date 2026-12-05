defmodule Toolkit.RouterTest do
  use ExUnit.Case, async: true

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
