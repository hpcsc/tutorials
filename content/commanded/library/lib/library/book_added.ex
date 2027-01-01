defmodule Library.BookAdded do
  @derive Jason.Encoder
  defstruct [:book_id, :title]
end
