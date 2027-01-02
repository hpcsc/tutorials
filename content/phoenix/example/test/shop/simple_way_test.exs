defmodule Shop.SimpleWayTest do
  use Shop.DataCase, async: true

  import Shop.AccountsFixtures
  import Shop.CatalogFixtures

  defmodule Inventory do
    alias Shop.Inventory.Supplier
    alias Shop.Repo

    def create_supplier(attrs) do
      Repo.insert(%Supplier{name: attrs["name"], email: attrs["email"]})
    end
  end

  defmodule Catalog do
    alias Shop.Catalog.Product
    alias Shop.Repo

    def get_product!(id), do: Repo.get!(Product, id)
  end

  test "an insert without a changeset saves a supplier with an empty email" do
    {:ok, supplier} = Inventory.create_supplier(%{"name" => "Cord", "email" => ""})

    assert supplier.email == ""
    assert Repo.reload!(supplier).email == ""
  end

  test "a query with only the ID gives a product to each user" do
    desk = product_fixture(user_scope_fixture(), name: "Desk")

    assert Catalog.get_product!(desk.id).name == "Desk"
  end
end
