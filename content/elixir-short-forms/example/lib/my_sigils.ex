defmodule MySigils do
  def sigil_i(text, []), do: String.to_integer(text)
  def sigil_SQL(text, []), do: {:sql, text}
end
