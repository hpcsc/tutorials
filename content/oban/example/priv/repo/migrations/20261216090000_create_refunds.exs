defmodule Studio.Repo.Migrations.CreateRefunds do
  use Ecto.Migration

  def change do
    create table(:refunds) do
      add :charge_id, :string, null: false
      add :idempotency_key, :string, null: false

      timestamps(type: :utc_datetime, updated_at: false)
    end

    create unique_index(:refunds, [:idempotency_key])
  end
end
