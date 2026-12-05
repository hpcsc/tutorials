defmodule MyList do
  def sum(list), do: sum(list, 0)

  defp sum([], total), do: total
  defp sum([head | tail], total), do: sum(tail, total + head)

  def body_sum([]), do: 0
  def body_sum([head | tail]), do: head + body_sum(tail)
end
