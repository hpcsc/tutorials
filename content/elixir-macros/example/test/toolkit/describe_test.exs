defmodule Toolkit.DescribeTest do
  use ExUnit.Case, async: true

  alias Lending.{BookLent, BookReturned, LendBook}

  test "an event with its own implementation uses it" do
    event = %BookLent{book_id: "b1", loan_id: "L1"}

    assert Toolkit.Describe.describe(event) == "book b1 is lent with loan L1"
  end

  test "an event with @derive uses the implementation for Any" do
    event = %BookReturned{book_id: "b1", loan_id: "L1"}

    assert Toolkit.Describe.describe(event) ==
             ~s(%Lending.BookReturned{book_id: "b1", loan_id: "L1"})
  end

  test "a struct without an implementation raises when the program runs" do
    assert_raise Protocol.UndefinedError, fn -> Toolkit.Describe.describe(struct(LendBook)) end
  end
end
