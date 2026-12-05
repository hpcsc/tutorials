defmodule Shop.Fixtures do
  alias Shop.Inventory

  def supplier_fixture(user_id, attrs \\ %{}) do
    attrs = Enum.into(attrs, %{name: "Acme", email: "sales@acme.example"})
    {:ok, supplier} = Inventory.create_supplier(user_id, attrs)
    supplier
  end
end
