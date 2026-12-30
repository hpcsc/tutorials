defmodule Studio.Email do
  use Ecto.Schema

  schema "emails" do
    field :to, :string
    field :subject, :string

    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end
