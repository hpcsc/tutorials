defmodule Library.Lending.LoanProcessTest do
  use ExUnit.Case, async: true

  alias Library.Lending.{BookLent, CancelLoan, LoanProcess, LoanRefused, RecordLoan}

  @book_lent %BookLent{book_id: "b1", loan_id: "l1", member_id: "m1"}

  test "a new loan asks the member to record it" do
    assert LoanProcess.interested?(@book_lent) == {:start, "l1"}

    assert LoanProcess.handle(%LoanProcess{}, @book_lent) == %RecordLoan{
             member_id: "m1",
             loan_id: "l1"
           }
  end

  test "a refused loan cancels the loan on the book" do
    process = LoanProcess.apply(%LoanProcess{}, @book_lent)
    refused = %LoanRefused{member_id: "m1", loan_id: "l1", reason: "loan_limit"}

    assert LoanProcess.handle(process, refused) == %CancelLoan{book_id: "b1", loan_id: "l1"}
  end
end
