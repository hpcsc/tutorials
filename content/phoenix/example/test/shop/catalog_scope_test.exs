defmodule Shop.CatalogScopeTest do
  use Shop.DataCase, async: true

  import Shop.AccountsFixtures
  import Shop.CatalogFixtures

  alias Shop.Catalog

  test "list_products returns only the products of the user in the scope" do
    ann = user_scope_fixture()
    ben = user_scope_fixture()
    lamp = product_fixture(ann, name: "Lamp")
    _desk = product_fixture(ben, name: "Desk")

    assert Catalog.list_products(ann) == [lamp]
  end

  test "get_product! raises for the product of another user" do
    ann = user_scope_fixture()
    ben = user_scope_fixture()
    desk = product_fixture(ben, name: "Desk")

    assert_raise Ecto.NoResultsError, fn -> Catalog.get_product!(ann, desk.id) end
  end

  test "list_products raises for a guest, who has no scope" do
    assert_raise FunctionClauseError, fn -> apply(Catalog, :list_products, [nil]) end
  end

  test "update_product crashes on the product of another user" do
    ann = user_scope_fixture()
    ben = user_scope_fixture()
    desk = product_fixture(ben, name: "Desk")

    assert_raise MatchError, fn -> Catalog.update_product(ann, desk, %{stock: 0}) end
  end

  test "a change to a product reaches the subscribers of its owner only" do
    ann = user_scope_fixture()
    ben = user_scope_fixture()
    :ok = Catalog.subscribe_products(ann)

    {:ok, lamp} = Catalog.create_product(ann, %{name: "Lamp", price: "9.90", stock: 3})
    {:ok, _desk} = Catalog.create_product(ben, %{name: "Desk", price: "99", stock: 1})

    assert_receive {:created, ^lamp}
    refute_receive {:created, %{name: "Desk"}}
  end
end
