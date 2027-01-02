defmodule Shop.NewProductTest do
  use Shop.DataCase, async: true

  alias Shop.{Catalog, Product}

  test "a new product is in the table" do
    {:ok, pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})
    assert Repo.get!(Product, pen.id).name == "Pen"
  end

  test "a product without a price gives an error" do
    {:error, changeset} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001"})
    assert errors_on(changeset) == %{price: ["can't be blank"]}
  end
end
