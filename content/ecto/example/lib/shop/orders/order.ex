defmodule Shop.Orders.Order do
  use Ecto.Schema
  import Ecto.Changeset

  alias Shop.Catalog.Product

  schema "orders" do
    field :quantity, :integer
    belongs_to :product, Product

    timestamps(type: :utc_datetime)
  end

  def changeset(order, %Product{} = product, attrs) do
    order
    |> cast(attrs, [:quantity])
    |> validate_required([:quantity])
    |> validate_number(:quantity, greater_than: 0)
    |> put_change(:product_id, product.id)
  end
end
