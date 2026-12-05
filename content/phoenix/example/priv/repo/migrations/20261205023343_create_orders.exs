defmodule Shop.Repo.Migrations.CreateOrders do
  use Ecto.Migration

  def change do
    create table(:orders) do
      add :reference, :string
      add :total, :decimal

      timestamps(type: :utc_datetime)
    end
  end
end
