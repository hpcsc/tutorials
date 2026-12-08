defmodule Mean do
  def empty, do: {0, 0}

  def from(number), do: {number, 1}

  def combine({sum_a, count_a}, {sum_b, count_b}), do: {sum_a + sum_b, count_a + count_b}

  def value({sum, count}), do: sum / count

  def of(numbers, chunk_size) do
    numbers
    |> Enum.chunk_every(chunk_size)
    |> Task.async_stream(fn chunk ->
      chunk |> Enum.map(&from/1) |> Enum.reduce(empty(), fn pair, acc -> combine(acc, pair) end)
    end)
    |> Enum.reduce(empty(), fn {:ok, pair}, acc -> combine(acc, pair) end)
    |> value()
  end

  def of_chunk_means(numbers, chunk_size) do
    numbers
    |> Enum.chunk_every(chunk_size)
    |> Task.async_stream(fn chunk -> Enum.sum(chunk) / length(chunk) end)
    |> Enum.map(fn {:ok, chunk_mean} -> chunk_mean end)
    |> then(fn chunk_means -> Enum.sum(chunk_means) / length(chunk_means) end)
  end
end
