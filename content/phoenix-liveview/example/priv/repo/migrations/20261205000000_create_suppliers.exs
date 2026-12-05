defmodule Shop.Repo.Migrations.CreateSuppliers do
  use Ecto.Migration

  def change do
    create table(:suppliers) do
      add :name, :string, null: false
      add :email, :string, null: false
      add :user_id, :integer, null: false

      timestamps(type: :utc_datetime)
    end

    create index(:suppliers, [:user_id])
  end
end
