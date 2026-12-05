defmodule Library.Lending.BookTest do
  use ExUnit.Case, async: true

  alias Library.Lending.{AddBook, Book, BookAdded, BookLent, LendBook}

  defp execute(past_events, command) do
    book = Enum.reduce(past_events, %Book{}, &Book.apply(&2, &1))
    Book.execute(book, command)
  end

  describe "lend" do
    test "an available book is lent to the member" do
      added = %BookAdded{book_id: "b1", title: "Dune"}
      command = %LendBook{book_id: "b1", loan_id: "l1", member_id: "m1"}

      assert execute([added], command) ==
               %BookLent{book_id: "b1", loan_id: "l1", member_id: "m1"}
    end

    test "a book that is lent cannot be lent again" do
      past_events = [
        %BookAdded{book_id: "b1", title: "Dune"},
        %BookLent{book_id: "b1", loan_id: "l1", member_id: "m1"}
      ]

      command = %LendBook{book_id: "b1", loan_id: "l2", member_id: "m2"}

      assert execute(past_events, command) == {:error, :book_already_lent}
    end

    test "a book that was never added is not found" do
      command = %LendBook{book_id: "b1", loan_id: "l1", member_id: "m1"}

      assert execute([], command) == {:error, :book_not_found}
    end
  end

  describe "add" do
    test "a book cannot be added twice" do
      added = %BookAdded{book_id: "b1", title: "Dune"}

      assert execute([added], %AddBook{book_id: "b1", title: "Dune"}) ==
               {:error, :book_already_added}
    end
  end
end
