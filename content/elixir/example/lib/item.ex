defmodule Item do
  @enforce_keys [:name, :cents]
  defstruct [:name, :cents, quantity: 1]

  def change_quantity(%Item{} = item, quantity), do: %{item | quantity: quantity}
end
