defmodule Studio.Bookings do
  import Ecto.Changeset, only: [change: 2]
  import Ecto.Query, only: [lock: 2]

  alias Studio.{Booking, Repo}
  alias Studio.Workers.{ChargeCard, RefundCharge, SendReceipt, SendReminder}

  def book(attrs) do
    Repo.transact(fn ->
      with {:ok, booking} <- Repo.insert(Booking.changeset(attrs)),
           {:ok, _job} <- Oban.insert(ChargeCard.new(%{booking_id: booking.id})),
           {:ok, _job} <- Oban.insert(reminder(booking)) do
        {:ok, booking}
      end
    end)
  end

  def get!(id), do: Repo.get!(Booking, id)

  def mark_paid(booking, charge_id) do
    Repo.transact(fn ->
      booking |> lock_row!() |> record_charge(charge_id)
    end)
  end

  defp record_charge(%{status: "pending"} = booking, charge_id) do
    with {:ok, booking} <- Repo.update(change(booking, status: "paid", charge_id: charge_id)),
         {:ok, _job} <- Oban.insert(SendReceipt.new(%{booking_id: booking.id})) do
      {:ok, booking}
    end
  end

  defp record_charge(%{status: "cancelled"} = booking, charge_id) do
    with {:ok, booking} <- Repo.update(change(booking, charge_id: charge_id)),
         {:ok, _job} <- refund(booking) do
      {:ok, booking}
    end
  end

  defp record_charge(booking, _charge_id), do: {:ok, booking}

  def mark_declined(booking) do
    Repo.transact(fn ->
      case lock_row!(booking) do
        %{status: "pending"} = booking -> Repo.update(change(booking, status: "declined"))
        booking -> {:ok, booking}
      end
    end)
  end

  def cancel(booking) do
    Repo.transact(fn ->
      booking = lock_row!(booking)
      reminders = Oban.Job.query(worker: SendReminder, args: %{booking_id: booking.id})

      with {:ok, booking} <- Repo.update(change(booking, status: "cancelled")),
           {:ok, _cancelled} <- Oban.cancel_all_jobs(reminders),
           {:ok, _job} <- refund(booking) do
        {:ok, booking}
      end
    end)
  end

  defp lock_row!(booking), do: Booking |> lock("FOR UPDATE") |> Repo.get!(booking.id)

  defp refund(%{charge_id: nil}), do: {:ok, nil}
  defp refund(%{charge_id: id}), do: Oban.insert(RefundCharge.new(%{charge_id: id}))

  defp reminder(booking) do
    SendReminder.new(%{booking_id: booking.id},
      scheduled_at: DateTime.add(booking.starts_at, -2, :hour)
    )
  end
end
