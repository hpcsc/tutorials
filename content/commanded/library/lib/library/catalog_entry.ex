defmodule Library.CatalogEntry do
  use Ecto.Schema

  @primary_key {:book_id, :string, autogenerate: false}

  schema "catalog_entries" do
    field :title, :string
    field :status, :string
    field :member_id, :string
  end
end
