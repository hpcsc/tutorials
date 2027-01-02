defmodule Shop.Catalog do
  import Ecto.Query

  alias Shop.{Product, Repo}

  def create_product(attrs) do
    %Product{}
    |> Product.changeset(attrs)
    |> Repo.insert()
  end

  def upsert_product(attrs) do
    %Product{}
    |> Product.changeset(attrs)
    |> Repo.insert(
      on_conflict: {:replace, [:price, :stock, :updated_at]},
      conflict_target: :sku,
      returning: true
    )
  end

  def import_products(rows) do
    now = DateTime.utc_now(:second)
    entries = Enum.map(rows, &Map.merge(&1, %{inserted_at: now, updated_at: now}))
    Repo.insert_all(Product, entries)
  end

  def rename_product(%Product{} = product, name) do
    product
    |> Product.changeset(%{name: name})
    |> Ecto.Changeset.optimistic_lock(:lock_version)
    |> Repo.update(stale_error_field: :lock_version)
  end

  def rename_from_form(%{"id" => id, "name" => name, "lock_version" => version}) do
    product = Repo.get!(Product, id)
    rename_product(%{product | lock_version: String.to_integer(version)}, name)
  end

  def list_low_stock(limit) do
    from(p in Product,
      where: p.stock < ^limit,
      order_by: [asc: p.stock, asc: p.name],
      select: {p.name, p.stock}
    )
    |> Repo.all()
  end

  def search_query(filters) do
    filters
    |> Enum.reduce(Product, fn
      {:name, name}, query -> where(query, [p], ilike(p.name, ^"%#{name}%"))
      {:max_price, price}, query -> where(query, [p], p.price <= ^price)
      {:status, status}, query -> where(query, [p], p.status == ^status)
    end)
    |> order_by(:name)
  end

  def search_products(filters) do
    filters
    |> search_query()
    |> Repo.all()
  end

  def count_by_category do
    from(p in Product,
      join: c in assoc(p, :category),
      group_by: c.name,
      order_by: c.name,
      select: {c.name, count(p.id)}
    )
    |> Repo.all()
  end

  def above_average_price do
    average = from(p in Product, select: avg(p.price))

    from(p in Product, where: p.price > subquery(average), order_by: p.name, select: p.name)
    |> Repo.all()
  end

  def products, do: from(p in Product, as: :product)

  def with_category(query) do
    join(query, :inner, [product: p], c in assoc(p, :category), as: :category)
  end

  def in_category(query, name) do
    where(query, [category: c], c.name == ^name)
  end

  def list_active_with_category do
    from(p in Product,
      join: c in assoc(p, :category),
      where: p.status == :active,
      order_by: [c.name, p.name],
      preload: [category: c]
    )
    |> Repo.all()
  end

  def validate_search(params) do
    types = %{query: :string, max_price: :decimal}

    {%{}, types}
    |> Ecto.Changeset.cast(params, Map.keys(types))
    |> Ecto.Changeset.validate_required([:query])
    |> Ecto.Changeset.apply_action(:validate)
  end
end
