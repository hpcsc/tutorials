defmodule Studio.Booking do
  use Ecto.Schema

  import Ecto.Changeset

  schema "bookings" do
    field :email, :string
    field :class_name, :string
    field :starts_at, :utc_datetime
    field :amount_cents, :integer
    field :card, :string
    field :status, :string, default: "pending"
    field :charge_id, :string

    timestamps(type: :utc_datetime)
  end

  def changeset(attrs) do
    %__MODULE__{}
    |> cast(attrs, [:email, :class_name, :starts_at, :amount_cents, :card])
    |> validate_required([:email, :class_name, :starts_at, :amount_cents, :card])
    |> validate_number(:amount_cents, greater_than: 0)
  end
end
