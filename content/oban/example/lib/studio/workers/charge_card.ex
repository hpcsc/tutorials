defmodule Studio.Workers.ChargeCard do
  use Oban.Worker, queue: :payments, max_attempts: 10

  alias Studio.{Bookings, Gateway}

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"booking_id" => booking_id}}) do
    booking = Bookings.get!(booking_id)

    case booking.status do
      "pending" -> charge(booking)
      "paid" -> :ok
      status -> {:cancel, "the booking is #{status}"}
    end
  end

  @impl Oban.Worker
  def timeout(_job), do: :timer.seconds(30)

  defp charge(booking) do
    case Gateway.charge(booking.card, booking.amount_cents, "booking-#{booking.id}") do
      {:ok, charge_id} ->
        Bookings.mark_paid(booking, charge_id)

      {:error, :declined} ->
        with {:ok, _booking} <- Bookings.mark_declined(booking), do: {:cancel, :card_declined}

      {:error, {:rate_limited, seconds}} ->
        {:snooze, seconds}

      {:error, :timeout} ->
        {:error, :gateway_timeout}
    end
  end
end
