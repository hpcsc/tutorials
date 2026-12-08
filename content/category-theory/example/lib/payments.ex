defmodule Payments do
  def totals(lines, chunk_size) do
    lines
    |> Enum.map(&Payment.parse/1)
    |> Result.all()
    |> Result.map(&Totals.of(&1, chunk_size))
  end
end
