defmodule Shop.OrdersFixtures do
  @moduledoc """
  This module defines test helpers for creating
  entities via the `Shop.Orders` context.
  """

  @doc """
  Generate a order.
  """
  def order_fixture(attrs \\ %{}) do
    {:ok, order} =
      attrs
      |> Enum.into(%{
        reference: "some reference",
        total: "120.5"
      })
      |> Shop.Orders.create_order()

    order
  end
end
