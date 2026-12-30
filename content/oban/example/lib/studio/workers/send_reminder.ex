defmodule Studio.Workers.SendReminder do
  use Oban.Worker, queue: :mailers

  alias Studio.{Bookings, Mailer}

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"booking_id" => booking_id}}) do
    booking = Bookings.get!(booking_id)

    if booking.status == "cancelled" do
      {:cancel, :booking_cancelled}
    else
      Mailer.deliver(booking.email, "#{booking.class_name} starts in two hours")
    end
  end
end
