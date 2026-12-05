defimpl Toolkit.Describe, for: Lending.BookLent do
  def describe(event), do: "book #{event.book_id} is lent with loan #{event.loan_id}"
end
