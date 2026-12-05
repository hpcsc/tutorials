defmodule SafeParse do
  def integer(text) do
    {:ok, String.to_integer(text)}
  rescue
    ArgumentError -> {:error, :not_an_integer}
  end
end
