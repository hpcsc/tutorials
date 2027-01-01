defmodule Shop.Category do
  use Ecto.Schema
  import Ecto.Changeset

  alias Shop.Product

  schema "categories" do
    field :name, :string
    has_many :products, Product

    timestamps(type: :utc_datetime)
  end

  def changeset(category, attrs) do
    category
    |> cast(attrs, [:name])
    |> validate_required([:name])
    |> unique_constraint(:name)
  end
end
