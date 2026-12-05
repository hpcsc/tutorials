defmodule Library.Repo.Migrations.CreateCatalogEntries do
  use Ecto.Migration

  def change do
    create table(:catalog_entries, primary_key: false) do
      add :book_id, :uuid, primary_key: true
      add :title, :text, null: false
      add :status, :text, null: false
      add :member_id, :uuid
    end
  end
end
