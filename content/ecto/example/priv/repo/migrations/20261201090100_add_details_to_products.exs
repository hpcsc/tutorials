defmodule Shop.Repo.Migrations.AddDetailsToProducts do
  use Ecto.Migration

  def change do
    alter table(:products) do
      add :stock, :integer, null: false, default: 0
      add :status, :string, null: false, default: "draft"
      add :dimensions, :map
    end
  end
end
