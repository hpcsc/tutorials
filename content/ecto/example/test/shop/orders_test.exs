defmodule Shop.OrdersTest do
  use Shop.DataCase, async: true

  alias Shop.{Catalog, Orders}
  alias Shop.Catalog.{Category, Product}
  alias Shop.Orders.Order

  defp hammer(stock) do
    {:ok, product} =
      Catalog.create_product(%{name: "Hammer", sku: "HAM-0001", price: "12.00", stock: stock})

    product
  end

  describe "place_order" do
    test "an order with enough stock commits the order and the new stock" do
      product = hammer(5)

      assert {:ok, %Order{quantity: 2}} = Orders.place_order(product.id, 2)
      assert Repo.get!(Product, product.id).stock == 3
    end

    test "an order with too little stock rolls back and returns the reason" do
      product = hammer(1)

      assert Orders.place_order(product.id, 2) == {:error, :insufficient_stock}
      assert Repo.aggregate(Order, :count) == 0
      assert Repo.get!(Product, product.id).stock == 1
    end
  end

  describe "place_order_multi" do
    test "success returns the result of each named step" do
      product = hammer(5)

      assert {:ok, changes} = Orders.place_order_multi(product.id, 1)
      assert Map.keys(changes) |> Enum.sort() == [:order, :product, :product_stock, :stock_check]
      assert changes.stock_check == 5
      assert changes.product_stock.stock == 4
    end

    test "failure names the step, its error and the results before it" do
      product = hammer(1)

      assert {:error, :stock_check, :insufficient_stock, %{product: %Product{}} = so_far} =
               Orders.place_order_multi(product.id, 2)

      assert Map.keys(so_far) == [:product]
    end
  end

  describe "transact" do
    test "a function that returns :ok raises, because the result must be a tuple" do
      error = assert_raise ArgumentError, fn -> Repo.transact(fn -> :ok end) end

      assert error.message == "expected to return {:ok, _} or {:error, _}, got: :ok"
    end

    test "an exception rolls back and raises again" do
      assert_raise RuntimeError, "oops", fn ->
        Repo.transact(fn ->
          Repo.insert!(%Category{name: "Raised"})
          raise "oops"
        end)
      end

      refute Repo.exists?(from c in Category, where: c.name == "Raised")
    end

    test "an inner transaction that fails rolls back the outer one" do
      result =
        Repo.transact(fn ->
          Repo.insert!(%Category{name: "Outer"})
          inner = Repo.transact(fn -> {:error, :inner} end)
          {:ok, inner}
        end)

      assert result == {:error, :rollback}
      refute Repo.exists?(from c in Category, where: c.name == "Outer")
    end

    test "a database error aborts the transaction, so the next statement fails" do
      hammer(1)

      error =
        assert_raise Postgrex.Error, fn ->
          Repo.transact(fn ->
            {:error, _changeset} =
              Catalog.create_product(%{name: "Copy", sku: "HAM-0001", price: "1"})

            Repo.insert!(%Category{name: "Failure note"})
            {:ok, :noted}
          end)
        end

      assert error.postgres.code == :in_failed_sql_transaction
    end

    test "mode: :savepoint keeps the transaction usable after a constraint error" do
      hammer(1)

      result =
        Repo.transact(fn ->
          changeset = Product.changeset(%Product{}, %{name: "Copy", sku: "HAM-0001", price: "1"})
          {:error, failed} = Repo.insert(changeset, mode: :savepoint)
          Repo.insert!(%Category{name: "Failure note"})
          {:ok, errors_on(failed)}
        end)

      assert result == {:ok, %{sku: ["has already been taken"]}}
      assert Repo.exists?(from c in Category, where: c.name == "Failure note")
    end
  end
end
