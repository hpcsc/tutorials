defmodule Library.Lending.LendingTest do
  use Library.AppCase

  import Commanded.Assertions.EventAssertions

  alias Library.{App, Repo}
  alias Library.Lending.{AddBook, CatalogEntry, LendBook, LoanCancelled, RegisterMember}

  test "the catalog shows a new book as soon as the dispatch returns" do
    book_id = Ecto.UUID.generate()

    :ok = App.dispatch(%AddBook{book_id: book_id, title: "Dune"}, consistency: :strong)

    assert %CatalogEntry{status: "available"} = Repo.get!(CatalogEntry, book_id)
  end

  test "a loan over the member limit is cancelled" do
    member_id = Ecto.UUID.generate()
    :ok = App.dispatch(%RegisterMember{member_id: member_id, name: "Ada"})

    book_ids =
      for title <- ["Dune", "Emma", "Ulysses", "Middlemarch"] do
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

    fourth_book_id = List.last(book_ids)

    assert_receive_event(App, LoanCancelled, fn event ->
      assert event.book_id == fourth_book_id
    end)
  end
end
