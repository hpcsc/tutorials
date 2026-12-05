defmodule Shop.Orders do
  import Ecto.Query

  alias Ecto.Multi
  alias Shop.Catalog.Product
  alias Shop.Orders.Order
  alias Shop.Repo

  def place_order(product_id, quantity) do
    Repo.transact(fn ->
      product = Repo.one!(from p in Product, where: p.id == ^product_id, lock: "FOR UPDATE")

      with :ok <- check_stock(product, quantity),
           {:ok, order} <- insert_order(product, quantity),
           {:ok, _product} <- take_stock(product, quantity) do
        {:ok, order}
      end
    end)
  end

  def place_order_multi(product_id, quantity) do
    Multi.new()
    |> Multi.one(:product, from(p in Product, where: p.id == ^product_id, lock: "FOR UPDATE"))
    |> Multi.run(:stock_check, fn _repo, %{product: product} ->
      with :ok <- check_stock(product, quantity), do: {:ok, product.stock}
    end)
    |> Multi.insert(:order, fn %{product: product} ->
      Order.changeset(%Order{}, product, %{quantity: quantity})
    end)
    |> Multi.update(:product_stock, fn %{product: product} ->
      Ecto.Changeset.change(product, stock: product.stock - quantity)
    end)
    |> Repo.transact()
  end

  defp check_stock(%Product{stock: stock}, quantity) when stock >= quantity, do: :ok
  defp check_stock(%Product{}, _quantity), do: {:error, :insufficient_stock}

  defp insert_order(product, quantity) do
    %Order{}
    |> Order.changeset(product, %{quantity: quantity})
    |> Repo.insert()
  end

  defp take_stock(product, quantity) do
    product
    |> Ecto.Changeset.change(stock: product.stock - quantity)
    |> Repo.update()
  end
end
