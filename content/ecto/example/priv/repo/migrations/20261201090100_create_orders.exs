defmodule Shop.Repo.Migrations.CreateOrders do
  use Ecto.Migration

  def change do
    create table(:orders) do
      add :product_id, references(:products, on_delete: :restrict), null: false
      add :quantity, :integer, null: false

      timestamps(type: :utc_datetime)
    end

    create index(:orders, [:product_id])
  end
end
