defmodule Library.Lending.BookLent do
  @derive Jason.Encoder
  defstruct [:book_id, :loan_id, :member_id]
end
