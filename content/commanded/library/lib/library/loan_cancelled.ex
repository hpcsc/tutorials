defmodule Library.LoanCancelled do
  @derive Jason.Encoder
  defstruct [:book_id, :loan_id]
end
