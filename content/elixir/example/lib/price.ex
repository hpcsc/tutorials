defprotocol Price do
  @doc "Returns the price in cents."
  def cents(thing)
end

defmodule GiftCard do
  defstruct [:value]
end

defimpl Price, for: Item do
  def cents(%Item{cents: cents, quantity: quantity}), do: cents * quantity
end

defimpl Price, for: GiftCard do
  def cents(%GiftCard{value: value}), do: value
end
