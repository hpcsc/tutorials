defmodule Shop.Catalog.Dimensions do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key false
  embedded_schema do
    field :width_cm, :integer
    field :height_cm, :integer
  end

  def changeset(dimensions, attrs) do
    dimensions
    |> cast(attrs, [:width_cm, :height_cm])
    |> validate_number(:width_cm, greater_than: 0)
    |> validate_number(:height_cm, greater_than: 0)
  end
end
