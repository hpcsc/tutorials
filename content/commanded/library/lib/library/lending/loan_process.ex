defmodule Library.Lending.LoanProcess do
  use Commanded.ProcessManagers.ProcessManager,
    application: Library.App,
    name: "Library.Lending.LoanProcess"

  alias Library.Lending.{BookLent, BookReturned, CancelLoan, EndLoan, LoanCancelled}
  alias Library.Lending.{LoanEnded, LoanRecorded, LoanRefused, RecordLoan}

  @derive Jason.Encoder
  defstruct [:loan_id, :book_id, :member_id]

  def interested?(%BookLent{loan_id: loan_id}), do: {:start, loan_id}
  def interested?(%LoanRecorded{loan_id: loan_id}), do: {:continue, loan_id}
  def interested?(%LoanRefused{loan_id: loan_id}), do: {:continue, loan_id}
  def interested?(%BookReturned{loan_id: loan_id}), do: {:continue, loan_id}
  def interested?(%LoanCancelled{loan_id: loan_id}), do: {:stop, loan_id}
  def interested?(%LoanEnded{loan_id: loan_id}), do: {:stop, loan_id}
  def interested?(_event), do: false

  def handle(%__MODULE__{}, %BookLent{} = event) do
    %RecordLoan{member_id: event.member_id, loan_id: event.loan_id}
  end

  def handle(%__MODULE__{} = process, %LoanRefused{}) do
    %CancelLoan{book_id: process.book_id, loan_id: process.loan_id}
  end

  def handle(%__MODULE__{} = process, %BookReturned{}) do
    %EndLoan{member_id: process.member_id, loan_id: process.loan_id}
  end

  def apply(%__MODULE__{} = process, %BookLent{} = event) do
    %{process | loan_id: event.loan_id, book_id: event.book_id, member_id: event.member_id}
  end
end
