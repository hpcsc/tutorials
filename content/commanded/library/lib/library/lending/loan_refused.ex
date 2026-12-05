defmodule Library.Lending.LoanRefused do
  @derive Jason.Encoder
  defstruct [:member_id, :loan_id, :reason]
end
