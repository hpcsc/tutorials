defmodule Shop.Repo.Migrations.AddRulesToProducts do
  use Ecto.Migration

  def change do
    create unique_index(:products, [:sku])
    create constraint(:products, :stock_must_not_be_negative, check: "stock >= 0")
  end
end
