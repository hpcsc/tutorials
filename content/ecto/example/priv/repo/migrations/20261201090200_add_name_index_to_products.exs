defmodule Shop.Repo.Migrations.AddNameIndexToProducts do
  use Ecto.Migration

  @disable_ddl_transaction true
  @disable_migration_lock true

  def change do
    create index(:products, [:name], concurrently: true)
  end
end
