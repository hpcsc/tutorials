defmodule Exchange.Money do
  def convert(cents, rate), do: div(cents * rate, 10_000)
end
