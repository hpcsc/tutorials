defmodule Studio.Gateway.Refund do
  use Ecto.Schema

  schema "refunds" do
    field :charge_id, :string
    field :idempotency_key, :string

    timestamps(type: :utc_datetime, updated_at: false)
  end
end
