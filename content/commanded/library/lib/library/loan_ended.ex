defmodule Library.LoanEnded do
  @derive Jason.Encoder
  defstruct [:member_id, :loan_id]
end
