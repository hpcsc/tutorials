defmodule Stock do
  def label(count) when is_integer(count) and count <= 0, do: "sold out"
  def label(1), do: "last one"
  def label(count) when is_integer(count), do: "in stock"
end
