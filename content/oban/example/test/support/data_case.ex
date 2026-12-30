defmodule Studio.DataCase do
  use ExUnit.CaseTemplate

  using do
    quote do
      use Oban.Testing, repo: Studio.Repo

      import Ecto.Query
      import Studio.DataCase

      alias Studio.{Bookings, Repo}
    end
  end

  setup do
    :ok = Ecto.Adapters.SQL.Sandbox.checkout(Studio.Repo)
  end

  def booking_attrs(overrides \\ %{}) do
    Map.merge(
      %{
        email: "ana@example.com",
        class_name: "Yoga",
        starts_at: ~U[2027-01-10 18:00:00Z],
        amount_cents: 2500,
        card: "card_ok"
      },
      Map.new(overrides)
    )
  end
end
