defmodule Library.Lending.BookAdded do
  @derive Jason.Encoder
  defstruct [:book_id, :title]
end
