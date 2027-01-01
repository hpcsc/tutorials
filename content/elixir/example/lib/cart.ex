defmodule Cart do
  def add(items, item) do
    [item | items]
  end

  def total(items) do
    Enum.sum_by(items, fn {_name, cents} -> cents end)
  end
end
