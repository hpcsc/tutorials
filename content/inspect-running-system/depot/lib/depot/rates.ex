defmodule Depot.Rates do
  def default, do: [{"MEL", 900}, {"BNE", 1100}, {"PER", 1600}, {"ADL", 1000}]

  def parse(csv) do
    for line <- String.split(csv, "\n", trim: true) do
      [city, cents] = String.split(line, ",")
      {city, String.to_integer(cents)}
    end
  end

  def price(%{to: city, grams: grams}), do: div(Depot.RateTable.rate(city) * grams, 1000)
end
