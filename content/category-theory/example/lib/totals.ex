defmodule Totals do
  def empty, do: %{}

  def combine(left, right), do: Map.merge(left, right, fn _customer, a, b -> a + b end)

  def of(payments) do
    payments
    |> Enum.map(fn payment -> %{payment.customer => payment.cents} end)
    |> Enum.reduce(empty(), fn totals, acc -> combine(acc, totals) end)
  end

  def of(payments, chunk_size) do
    payments
    |> Enum.chunk_every(chunk_size)
    |> Task.async_stream(&of/1)
    |> Enum.reduce(empty(), fn {:ok, totals}, acc -> combine(acc, totals) end)
  end
end
