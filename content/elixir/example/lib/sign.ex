defmodule Sign do
  def describe(n) when is_integer(n) and n < 0, do: "negative"
  def describe(0), do: "zero"
  def describe(n) when is_integer(n), do: "positive"
end
