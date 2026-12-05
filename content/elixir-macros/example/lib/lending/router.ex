defmodule Lending.Router do
  use Toolkit.Router

  alias Lending.{Book, LendBook, ReturnBook}

  route LendBook, to: Book
  route ReturnBook, to: Book
end
