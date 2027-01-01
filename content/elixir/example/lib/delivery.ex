defmodule Delivery do
  @moduledoc "Prices of a delivery."

  @doc "Returns the price in cents."
  def price(:pickup), do: 0
  def price({:letter, _grams}), do: 150
  def price({:parcel, grams}), do: 500 + weight_price(grams)

  defp weight_price(grams), do: div(grams, 1_000) * 200
end
