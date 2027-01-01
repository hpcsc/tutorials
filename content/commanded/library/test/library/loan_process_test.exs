defmodule Library.LoanProcessTest do
  use ExUnit.Case, async: true

  alias Library.{BookLent, CancelLoan, LoanProcess, LoanRefused, RecordLoan}

  @book_lent %BookLent{book_id: "dune", loan_id: "loan-1", member_id: "ada"}

  test "a new loan asks the member to record it" do
    assert LoanProcess.interested?(@book_lent) == {:start, "loan-1"}

    assert LoanProcess.handle(%LoanProcess{}, @book_lent) == %RecordLoan{
             member_id: "ada",
             loan_id: "loan-1"
           }
  end

  test "a refused loan cancels the loan on the book" do
    process = LoanProcess.apply(%LoanProcess{}, @book_lent)
    refused = %LoanRefused{member_id: "ada", loan_id: "loan-1", reason: "loan_limit"}

    assert LoanProcess.handle(process, refused) == %CancelLoan{book_id: "dune", loan_id: "loan-1"}
  end
end
