defmodule Library.Book do
  alias Library.{AddBook, Book, BookAdded, BookLent, BookReturned, CancelLoan}
  alias Library.{LendBook, LoanCancelled, ReturnBook}

  defstruct [:book_id, :title, :loan_id, :member_id]

  def execute(%Book{book_id: nil}, %AddBook{} = command) do
    %BookAdded{book_id: command.book_id, title: command.title}
  end

  def execute(%Book{}, %AddBook{}), do: {:error, :book_already_added}

  def execute(%Book{book_id: nil}, _command), do: {:error, :book_not_found}

  def execute(%Book{loan_id: nil} = book, %LendBook{} = command) do
    %BookLent{book_id: book.book_id, loan_id: command.loan_id, member_id: command.member_id}
  end

  def execute(%Book{}, %LendBook{}), do: {:error, :book_already_lent}

  def execute(%Book{loan_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

  def execute(%Book{} = book, %ReturnBook{}) do
    %BookReturned{book_id: book.book_id, loan_id: book.loan_id, member_id: book.member_id}
  end

  def execute(%Book{loan_id: loan_id} = book, %CancelLoan{loan_id: loan_id}) do
    %LoanCancelled{book_id: book.book_id, loan_id: loan_id}
  end

  def execute(%Book{}, %CancelLoan{}), do: []

  def apply(%Book{} = book, %BookAdded{} = event) do
    %{book | book_id: event.book_id, title: event.title}
  end

  def apply(%Book{} = book, %BookLent{} = event) do
    %{book | loan_id: event.loan_id, member_id: event.member_id}
  end

  def apply(%Book{} = book, %BookReturned{}), do: %{book | loan_id: nil, member_id: nil}

  def apply(%Book{} = book, %LoanCancelled{}), do: %{book | loan_id: nil, member_id: nil}
end
