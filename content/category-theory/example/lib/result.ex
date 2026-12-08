defmodule Result do
  def ok(value), do: {:ok, value}

  def map({:ok, value}, fun), do: {:ok, fun.(value)}
  def map({:error, _reason} = error, _fun), do: error

  def bind({:ok, value}, fun), do: fun.(value)
  def bind({:error, _reason} = error, _fun), do: error

  def all(results) do
    results
    |> Enum.reduce_while({:ok, []}, fn
      {:ok, value}, {:ok, values} -> {:cont, {:ok, [value | values]}}
      {:error, _reason} = error, _values -> {:halt, error}
    end)
    |> map(&Enum.reverse/1)
  end

  def collect(results) do
    reasons = for {:error, reason} <- results, do: reason

    if reasons == [] do
      {:ok, for({:ok, value} <- results, do: value)}
    else
      {:error, reasons}
    end
  end
end
