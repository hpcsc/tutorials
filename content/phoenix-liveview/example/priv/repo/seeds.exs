alias Shop.Inventory

{:ok, _} = Inventory.create_supplier(1, %{name: "Beta", email: "a@example.com"})
{:ok, _} = Inventory.create_supplier(1, %{name: "Alpha", email: "z@example.com"})
{:ok, _} = Inventory.create_supplier(2, %{name: "Other", email: "other@example.com"})
