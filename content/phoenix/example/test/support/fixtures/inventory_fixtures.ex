defmodule Shop.InventoryFixtures do
  @moduledoc """
  This module defines test helpers for creating
  entities via the `Shop.Inventory` context.
  """

  @doc """
  Generate a supplier.
  """
  def supplier_fixture(attrs \\ %{}) do
    {:ok, supplier} =
      attrs
      |> Enum.into(%{
        email: "some email",
        name: "some name"
      })
      |> Shop.Inventory.create_supplier()

    supplier
  end
end
