Logger.configure(level: :warning)

import Ecto.Query

alias Shop.{Catalog, Order, Product, Repo}

place_order = fn product_id, query_lock ->
  Repo.transact(fn ->
    product = Repo.one!(query_lock.(from p in Product, where: p.id == ^product_id))

    if product.stock >= 1 do
      {:ok, _product} =
        product |> Ecto.Changeset.change(stock: product.stock - 1) |> Repo.update()

      %Order{} |> Order.changeset(product, %{quantity: 1}) |> Repo.insert()
    else
      {:error, :insufficient_stock}
    end
  end)
end

for {label, query_lock} <- [
      {"without a lock", & &1},
      {"with FOR UPDATE", &lock(&1, "FOR UPDATE")}
    ] do
  {:ok, product} =
    Catalog.create_product(%{name: "Last item", sku: "LST-0001", price: "1", stock: 1})

  results =
    1..20
    |> Enum.map(fn _ -> Task.async(fn -> place_order.(product.id, query_lock) end) end)
    |> Task.await_many()

  succeeded = Enum.count(results, &match?({:ok, _}, &1))
  IO.puts("#{label}: #{succeeded} of 20 orders for the last item succeeded")

  Repo.delete_all(from o in Order, where: o.product_id == ^product.id)
  Repo.delete!(Repo.get!(Product, product.id))
end
