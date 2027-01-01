defmodule Discount do
  def percent(total) do
    cond do
      total >= 10_000 -> 10
      total >= 5_000 -> 5
      true -> 0
    end
  end
end
