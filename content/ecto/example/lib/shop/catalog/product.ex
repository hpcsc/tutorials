defmodule Shop.Catalog.Product do
  use Ecto.Schema
  import Ecto.Changeset

  alias Shop.Catalog.{Category, Dimensions, Tag}

  schema "products" do
    field :name, :string
    field :sku, :string
    field :price, :decimal
    field :stock, :integer, default: 0
    field :status, Ecto.Enum, values: [:draft, :active, :archived], default: :draft
    field :lock_version, :integer, default: 1
    embeds_one :dimensions, Dimensions, on_replace: :update
    belongs_to :category, Category
    many_to_many :tags, Tag, join_through: "products_tags", on_replace: :delete

    timestamps(type: :utc_datetime)
  end

  def changeset(product, attrs) do
    product
    |> cast(attrs, [:name, :sku, :price, :stock, :status, :category_id])
    |> cast_embed(:dimensions)
    |> validate_required([:name, :sku, :price])
    |> validate_length(:name, min: 2, max: 100)
    |> validate_format(:sku, ~r/^[A-Z]{3}-\d{4}$/)
    |> validate_number(:price, greater_than: 0)
    |> unique_constraint(:sku)
    |> check_constraint(:stock, name: :stock_must_not_be_negative)
    |> foreign_key_constraint(:category_id)
  end
end
