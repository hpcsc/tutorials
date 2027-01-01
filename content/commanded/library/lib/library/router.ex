defmodule Library.Router do
  use Commanded.Commands.Router

  alias Library.{AddBook, Book, BookLifespan, CancelLoan, EndLoan, LendBook, Member}
  alias Library.{RecordLoan, RegisterMember, ReturnBook}

  identify Book, by: :book_id, prefix: "book-"
  identify Member, by: :member_id, prefix: "member-"

  dispatch [AddBook, LendBook, ReturnBook, CancelLoan], to: Book, lifespan: BookLifespan
  dispatch [RegisterMember, RecordLoan, EndLoan], to: Member
end
