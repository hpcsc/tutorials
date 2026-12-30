defmodule Studio.Repo.Migrations.CreateBookings do
  use Ecto.Migration

  def change do
    create table(:bookings) do
      add :email, :string, null: false
      add :class_name, :string, null: false
      add :starts_at, :utc_datetime, null: false
      add :amount_cents, :integer, null: false
      add :card, :string, null: false
      add :status, :string, null: false, default: "pending"
      add :charge_id, :string

      timestamps(type: :utc_datetime)
    end

    create table(:charges) do
      add :idempotency_key, :string
      add :card, :string, null: false
      add :amount_cents, :integer, null: false

      timestamps(type: :utc_datetime, updated_at: false)
    end

    create unique_index(:charges, [:idempotency_key])

    create table(:gateway_calls) do
      add :card, :string, null: false
      add :idempotency_key, :string

      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create table(:emails) do
      add :to, :string, null: false
      add :subject, :string, null: false

      timestamps(type: :utc_datetime_usec, updated_at: false)
    end
  end
end
