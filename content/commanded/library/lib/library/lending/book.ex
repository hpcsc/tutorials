defmodule Library.Lending.Book do
  alias Library.Lending.{AddBook, BookAdded, BookLent, BookReturned, CancelLoan}
  alias Library.Lending.{LendBook, LoanCancelled, ReturnBook}

  defstruct [:book_id, :title, :loan_id, :member_id]

  def execute(%__MODULE__{book_id: nil}, %AddBook{} = command) do
    %BookAdded{book_id: command.book_id, title: command.title}
  end

  def execute(%__MODULE__{}, %AddBook{}), do: {:error, :book_already_added}

  def execute(%__MODULE__{book_id: nil}, _command), do: {:error, :book_not_found}

  def execute(%__MODULE__{loan_id: nil} = book, %LendBook{} = command) do
    %BookLent{book_id: book.book_id, loan_id: command.loan_id, member_id: command.member_id}
  end

  def execute(%__MODULE__{}, %LendBook{}), do: {:error, :book_already_lent}

  def execute(%__MODULE__{loan_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

  def execute(%__MODULE__{} = book, %ReturnBook{}) do
    %BookReturned{book_id: book.book_id, loan_id: book.loan_id, member_id: book.member_id}
  end

  def execute(%__MODULE__{loan_id: loan_id} = book, %CancelLoan{loan_id: loan_id}) do
    %LoanCancelled{book_id: book.book_id, loan_id: loan_id}
  end

  def execute(%__MODULE__{}, %CancelLoan{}), do: []

  def apply(%__MODULE__{} = book, %BookAdded{} = event) do
    %{book | book_id: event.book_id, title: event.title}
  end

  def apply(%__MODULE__{} = book, %BookLent{} = event) do
    %{book | loan_id: event.loan_id, member_id: event.member_id}
  end

  def apply(%__MODULE__{} = book, %BookReturned{}), do: %{book | loan_id: nil, member_id: nil}

  def apply(%__MODULE__{} = book, %LoanCancelled{}), do: %{book | loan_id: nil, member_id: nil}
end
