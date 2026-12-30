defmodule Studio.Workers.DailyReport do
  use Oban.Worker, queue: :reports, max_attempts: 3

  import Ecto.Query, only: [where: 3]

  alias Studio.{Booking, Mailer, Repo}

  @impl Oban.Worker
  def perform(%Oban.Job{inserted_at: inserted_at}) do
    since = DateTime.add(inserted_at, -1, :day)

    paid =
      Booking
      |> where([b], b.status == "paid" and b.updated_at >= ^since)
      |> Repo.aggregate(:count)

    Mailer.deliver("owner@studio.test", "#{paid} paid bookings since #{since}")
  end

  @impl Oban.Worker
  def backoff(%Oban.Job{attempt: attempt}), do: attempt * 300
end
