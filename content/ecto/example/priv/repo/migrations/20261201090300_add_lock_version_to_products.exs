defmodule Shop.Repo.Migrations.AddLockVersionToProducts do
  use Ecto.Migration

  def change do
    alter table(:products) do
      add :lock_version, :integer, null: false, default: 1
    end
  end
end
