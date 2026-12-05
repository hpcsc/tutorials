defmodule Shop.Repo.Migrations.CreateCatalog do
  use Ecto.Migration

  def change do
    create table(:categories) do
      add :name, :string, null: false

      timestamps(type: :utc_datetime)
    end

    create unique_index(:categories, [:name])

    create table(:products) do
      add :name, :string, null: false
      add :sku, :string, null: false
      add :price, :decimal, precision: 10, scale: 2, null: false
      add :stock, :integer, null: false, default: 0
      add :status, :string, null: false, default: "draft"
      add :dimensions, :map
      add :lock_version, :integer, null: false, default: 1
      add :category_id, references(:categories, on_delete: :restrict)

      timestamps(type: :utc_datetime)
    end

    create unique_index(:products, [:sku])
    create index(:products, [:category_id])
    create constraint(:products, :stock_must_not_be_negative, check: "stock >= 0")

    create table(:tags) do
      add :name, :string, null: false
    end

    create table(:products_tags, primary_key: false) do
      add :product_id, references(:products, on_delete: :delete_all), null: false
      add :tag_id, references(:tags, on_delete: :delete_all), null: false
    end

    create unique_index(:products_tags, [:product_id, :tag_id])
  end
end
