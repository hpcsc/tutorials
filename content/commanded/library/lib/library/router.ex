defmodule Library.Router do
  use Commanded.Commands.Router

  alias Library.Lending.{AddBook, Book, BookLifespan, CancelLoan, EndLoan, LendBook, Member}
  alias Library.Lending.{RecordLoan, RegisterMember, ReturnBook}

  identify Book, by: :book_id, prefix: "book-"
  identify Member, by: :member_id, prefix: "member-"

  dispatch [AddBook, LendBook, ReturnBook, CancelLoan], to: Book, lifespan: BookLifespan
  dispatch [RegisterMember, RecordLoan, EndLoan], to: Member
end
