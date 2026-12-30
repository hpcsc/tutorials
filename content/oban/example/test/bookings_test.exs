defmodule Studio.BookingsTest do
  use Studio.DataCase, async: false

  alias Studio.Booking
  alias Studio.Workers.{ChargeCard, SendReminder}

  describe "book" do
    test "a booking enqueues a charge now and a reminder two hours before the class" do
      {:ok, booking} = Bookings.book(booking_attrs())

      assert_enqueued worker: ChargeCard, args: %{booking_id: booking.id}, queue: :payments
      assert_enqueued worker: SendReminder, scheduled_at: ~U[2027-01-10 16:00:00Z]
    end

    test "an invalid booking inserts no booking and no job" do
      assert {:error, _changeset} = Bookings.book(booking_attrs(amount_cents: 0))

      assert Repo.aggregate(Booking, :count) == 0
      assert all_enqueued() == []
    end

    test "a rollback after the booking removes the booking and its jobs" do
      assert {:error, :later_step_failed} =
               Repo.transact(fn ->
                 {:ok, _booking} = Bookings.book(booking_attrs())
                 {:error, :later_step_failed}
               end)

      assert Repo.aggregate(Booking, :count) == 0
      assert Repo.aggregate(Oban.Job, :count) == 0
    end

    test "Oban.insert/4 adds the job to an Ecto.Multi" do
      {:ok, %{booking: booking, charge: charge}} =
        Ecto.Multi.new()
        |> Ecto.Multi.insert(:booking, Booking.changeset(booking_attrs()))
        |> Oban.insert(:charge, fn %{booking: booking} ->
          ChargeCard.new(%{booking_id: booking.id})
        end)
        |> Repo.transaction()

      assert charge.args == %{booking_id: booking.id}
      assert_enqueued worker: ChargeCard, args: %{booking_id: booking.id}
    end

    test "a class that starts within two hours gets a reminder that the stager makes available at once" do
      starts_at = DateTime.add(DateTime.utc_now(), 1, :hour)
      {:ok, _booking} = Bookings.book(booking_attrs(starts_at: starts_at))

      [reminder] = all_enqueued(worker: SendReminder)
      assert reminder.state == "scheduled"
      assert DateTime.compare(reminder.scheduled_at, DateTime.utc_now()) == :lt
    end
  end

  describe "cancel" do
    test "cancels the reminder of the booking and leaves the reminders of other bookings" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, other} = Bookings.book(booking_attrs(email: "ben@example.com"))

      {:ok, cancelled} = Bookings.cancel(booking)

      assert cancelled.status == "cancelled"
      refute_enqueued worker: SendReminder, args: %{booking_id: booking.id}
      assert_enqueued worker: SendReminder, args: %{booking_id: other.id}
    end

    test "a reminder that runs for a cancelled booking cancels itself and sends no email" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = Bookings.cancel(booking)

      assert {:cancel, :booking_cancelled} = perform_job(SendReminder, %{booking_id: booking.id})
      assert Repo.aggregate(Studio.Email, :count) == 0
    end
  end
end
