ExUnit.start()

defmodule Samples do
  def run(fun) do
    :rand.seed(:exsss, {7, 11, 13})
    for _sample <- 1..200, do: fun.()
  end

  def integer, do: :rand.uniform(201) - 101

  def integers, do: list_of(&integer/0)

  def word, do: Enum.random(["", "a", "bc", "def", "ann", "x y"])

  def totals, do: Map.new(list_of(fn -> {Enum.random(["ann", "bob", "cy"]), integer()} end))

  def payments do
    list_of(fn ->
      %Payment{customer: Enum.random(["ann", "bob", "cy"]), cents: :rand.uniform(5000)}
    end)
  end

  def result do
    Enum.random([{:ok, integer()}, {:error, Enum.random([:not_found, :timeout])}])
  end

  def list_of(fun), do: for(_index <- 1..:rand.uniform(9)//1, do: fun.()) |> Enum.drop(1)
end
