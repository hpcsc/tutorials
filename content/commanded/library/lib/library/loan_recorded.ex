defmodule Library.LoanRecorded do
  @derive Jason.Encoder
  defstruct [:member_id, :loan_id]
end
