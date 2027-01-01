defmodule Studio.BookingsTest do
  use Studio.DataCase, async: false

  alias Studio.Booking
  alias Studio.Gateway.Refund
  alias Studio.Workers.{ChargeCard, RefundCharge, SendReceipt, SendReminder}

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

    test "a booking with no charge gets no refund" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = Bookings.cancel(booking)

      refute_enqueued worker: RefundCharge
    end

    test "a paid booking gets a refund" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, booking} = Bookings.mark_paid(booking, "ch_1")

      assert {:ok, %{status: "cancelled"}} = Bookings.cancel(booking)
      assert_enqueued worker: RefundCharge, args: %{charge_id: "ch_1"}
    end
  end

  describe "mark_paid" do
    test "a booking that was cancelled during the charge stays cancelled and gets a refund" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = Bookings.cancel(booking)

      assert booking.status == "pending"
      assert {:ok, %{status: "cancelled", charge_id: "ch_1"}} = Bookings.mark_paid(booking, "ch_1")
      assert_enqueued worker: RefundCharge, args: %{charge_id: "ch_1"}
      refute_enqueued worker: SendReceipt
    end

    test "a second call for a paid booking enqueues no second receipt" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = Bookings.mark_paid(booking, "ch_1")

      assert {:ok, %{status: "paid"}} = Bookings.mark_paid(booking, "ch_1")
      assert length(all_enqueued(worker: SendReceipt)) == 1
    end
  end

  describe "mark_declined" do
    test "a cancelled booking stays cancelled" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = Bookings.cancel(booking)

      assert {:ok, %{status: "cancelled"}} = Bookings.mark_declined(booking)
    end
  end

  test "two attempts of a refund give one refund" do
    assert {:ok, refund_id} = perform_job(RefundCharge, %{charge_id: "ch_1"})
    assert {:ok, ^refund_id} = perform_job(RefundCharge, %{charge_id: "ch_1"})
    assert Repo.aggregate(Refund, :count) == 1
  end
end
