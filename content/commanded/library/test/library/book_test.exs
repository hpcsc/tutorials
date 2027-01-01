defmodule Library.BookTest do
  use ExUnit.Case, async: true

  alias Library.{AddBook, Book, BookAdded, BookLent, LendBook}

  defp execute(past_events, command) do
    book = Enum.reduce(past_events, %Book{}, &Book.apply(&2, &1))
    Book.execute(book, command)
  end

  describe "lend" do
    test "an available book is lent to the member" do
      added = %BookAdded{book_id: "dune", title: "Dune"}
      command = %LendBook{book_id: "dune", loan_id: "loan-1", member_id: "ada"}

      assert execute([added], command) ==
               %BookLent{book_id: "dune", loan_id: "loan-1", member_id: "ada"}
    end

    test "a book that is lent cannot be lent again" do
      past_events = [
        %BookAdded{book_id: "dune", title: "Dune"},
        %BookLent{book_id: "dune", loan_id: "loan-1", member_id: "ada"}
      ]

      command = %LendBook{book_id: "dune", loan_id: "loan-2", member_id: "ben"}

      assert execute(past_events, command) == {:error, :book_already_lent}
    end

    test "a book that was never added is not found" do
      command = %LendBook{book_id: "dune", loan_id: "loan-1", member_id: "ada"}

      assert execute([], command) == {:error, :book_not_found}
    end
  end

  describe "add" do
    test "a book cannot be added twice" do
      added = %BookAdded{book_id: "dune", title: "Dune"}

      assert execute([added], %AddBook{book_id: "dune", title: "Dune"}) ==
               {:error, :book_already_added}
    end
  end
end
