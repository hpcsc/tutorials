defmodule Library.LendingTest do
  use Library.AppCase

  import Commanded.Assertions.EventAssertions

  alias Library.{AddBook, App, CatalogEntry, LendBook, LoanCancelled, RegisterMember, Repo}

  test "the catalog shows a new book as soon as the dispatch returns" do
    :ok = App.dispatch(%AddBook{book_id: "dune", title: "Dune"}, consistency: :strong)

    assert %CatalogEntry{status: "available"} = Repo.get!(CatalogEntry, "dune")
  end

  test "a loan over the member limit is cancelled" do
    :ok = App.dispatch(%RegisterMember{member_id: "ada", name: "Ada"})

    for id <- ["dune", "emma", "ulysses", "middlemarch"] do
      :ok = App.dispatch(%AddBook{book_id: id, title: String.capitalize(id)})
      :ok = App.dispatch(%LendBook{book_id: id, loan_id: "loan-of-#{id}", member_id: "ada"})
    end

    assert_receive_event(App, LoanCancelled, fn event ->
      assert event.book_id == "middlemarch"
    end)
  end
end
