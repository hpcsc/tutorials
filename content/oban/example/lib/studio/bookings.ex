defmodule Studio.Bookings do
  import Ecto.Changeset, only: [change: 2]

  alias Studio.{Booking, Repo}
  alias Studio.Workers.{ChargeCard, SendReceipt, SendReminder}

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
      with {:ok, booking} <- Repo.update(change(booking, status: "paid", charge_id: charge_id)),
           {:ok, _job} <- Oban.insert(SendReceipt.new(%{booking_id: booking.id})) do
        {:ok, booking}
      end
    end)
  end

  def mark_declined(booking), do: Repo.update(change(booking, status: "declined"))

  def cancel(booking) do
    Repo.transact(fn ->
      reminders = Oban.Job.query(worker: SendReminder, args: %{booking_id: booking.id})

      with {:ok, booking} <- Repo.update(change(booking, status: "cancelled")),
           {:ok, _cancelled} <- Oban.cancel_all_jobs(reminders) do
        {:ok, booking}
      end
    end)
  end

  defp reminder(booking) do
    SendReminder.new(%{booking_id: booking.id},
      scheduled_at: DateTime.add(booking.starts_at, -2, :hour)
    )
  end
end
