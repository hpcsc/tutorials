defmodule Lending.BookReturned do
  @derive Toolkit.Describe
  defstruct [:book_id, :loan_id]
end
