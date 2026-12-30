defmodule Studio.Workers.SendReceipt do
  use Oban.Worker, queue: :mailers, unique: [keys: [:booking_id], period: :infinity]

  alias Studio.{Bookings, Mailer}

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"booking_id" => booking_id}}) do
    booking = Bookings.get!(booking_id)

    Mailer.deliver(booking.email, "Receipt for #{booking.class_name}")
  end
end
