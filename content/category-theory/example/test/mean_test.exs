defmodule MeanTest do
  use ExUnit.Case, async: true

  @numbers [3, 1, 4, 1, 5, 9]

  test "of gives the mean of all numbers for each chunk size" do
    for size <- 1..6, do: assert(Mean.of(@numbers, size) == 23 / 6)
  end

  test "of_chunk_means is right only when all chunks have the same size" do
    assert Mean.of_chunk_means(@numbers, 2) == 23 / 6
    assert Mean.of_chunk_means(@numbers, 4) == 4.625
  end
end
