defmodule Library.LoanRefused do
  @derive Jason.Encoder
  defstruct [:member_id, :loan_id, :reason]
end
