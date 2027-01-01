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
    booking.card
    |> Gateway.charge(booking.amount_cents, "booking-#{booking.id}")
    |> finish(booking)
  end

  defp finish({:ok, charge_id}, booking), do: Bookings.mark_paid(booking, charge_id)

  defp finish({:error, :timeout}, _booking), do: {:error, :gateway_timeout}

  defp finish({:error, :declined}, booking) do
    with {:ok, _booking} <- Bookings.mark_declined(booking), do: {:cancel, :card_declined}
  end

  defp finish({:error, {:rate_limited, seconds}}, _booking), do: {:snooze, seconds}
end
