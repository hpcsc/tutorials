defmodule Studio.Gateway.Call do
  use Ecto.Schema

  schema "gateway_calls" do
    field :card, :string
    field :idempotency_key, :string

    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end
