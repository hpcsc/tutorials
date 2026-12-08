defmodule Trace do
  def double(number) do
    send(self(), {:trace, "double(#{number})"})
    number * 2
  end

  def add_one(number) do
    send(self(), {:trace, "add_one(#{number})"})
    number + 1
  end

  def calls, do: collect([])

  defp collect(calls) do
    receive do
      {:trace, call} -> collect([call | calls])
    after
      0 -> Enum.reverse(calls)
    end
  end
end
