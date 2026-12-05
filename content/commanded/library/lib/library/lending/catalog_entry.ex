defmodule Library.Lending.CatalogEntry do
  use Ecto.Schema

  @primary_key {:book_id, :binary_id, autogenerate: false}

  schema "catalog_entries" do
    field :title, :string
    field :status, :string
    field :member_id, :binary_id
  end
end
