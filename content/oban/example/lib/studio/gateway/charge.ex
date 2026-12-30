defmodule Studio.Gateway.Charge do
  use Ecto.Schema

  schema "charges" do
    field :idempotency_key, :string
    field :card, :string
    field :amount_cents, :integer

    timestamps(type: :utc_datetime, updated_at: false)
  end
end
