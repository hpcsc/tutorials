defmodule Lending.Book do
  use Toolkit.Aggregate

  alias Lending.{BookLent, BookReturned, LendBook, ReturnBook}

  defstruct [:book_id, :loan_id]

  @impl Toolkit.Aggregate
  def execute(%__MODULE__{loan_id: nil}, %LendBook{} = command) do
    %BookLent{book_id: command.book_id, loan_id: command.loan_id}
  end

  def execute(%__MODULE__{}, %LendBook{}), do: {:error, :book_already_lent}

  def execute(%__MODULE__{loan_id: nil}, %ReturnBook{}), do: {:error, :book_not_lent}

  def execute(%__MODULE__{} = book, %ReturnBook{}) do
    %BookReturned{book_id: book.book_id, loan_id: book.loan_id}
  end

  @impl Toolkit.Aggregate
  def apply(%__MODULE__{} = book, %BookLent{} = event) do
    %{book | book_id: event.book_id, loan_id: event.loan_id}
  end

  def apply(%__MODULE__{} = book, %BookReturned{}), do: %{book | loan_id: nil}
end
