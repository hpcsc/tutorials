defmodule Studio.Workers.ChargeCardTest do
  use Studio.DataCase, async: false

  alias Studio.Gateway
  alias Studio.Gateway.{Call, Charge}
  alias Studio.Workers.{ChargeCard, SendReceipt}

  describe "perform" do
    test "a paid card marks the booking as paid and enqueues one receipt" do
      {:ok, booking} = Bookings.book(booking_attrs())

      assert {:ok, %{status: "paid"}} = perform_job(ChargeCard, %{booking_id: booking.id})
      assert_enqueued worker: SendReceipt, args: %{booking_id: booking.id}
    end

    test "a declined card cancels the job and marks the booking as declined" do
      {:ok, booking} = Bookings.book(booking_attrs(card: "card_declined"))

      assert {:cancel, :card_declined} = perform_job(ChargeCard, %{booking_id: booking.id})
      assert Bookings.get!(booking.id).status == "declined"
    end

    test "a timeout of the gateway returns an error, so the job retries" do
      {:ok, booking} = Bookings.book(booking_attrs(card: "card_flaky"))

      assert {:error, :gateway_timeout} = perform_job(ChargeCard, %{booking_id: booking.id})
      assert {:error, :gateway_timeout} = perform_job(ChargeCard, %{booking_id: booking.id})
      assert {:ok, %{status: "paid"}} = perform_job(ChargeCard, %{booking_id: booking.id})
    end

    test "a busy gateway snoozes the job for the seconds that the gateway asks for" do
      {:ok, booking} = Bookings.book(booking_attrs(card: "card_busy"))

      assert {:snooze, 30} = perform_job(ChargeCard, %{booking_id: booking.id})
    end

    test "a second run for a paid booking does nothing and does not call the gateway" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = perform_job(ChargeCard, %{booking_id: booking.id})

      assert :ok = perform_job(ChargeCard, %{booking_id: booking.id})
      assert Repo.aggregate(Call, :count) == 1
    end

    test "a run for a cancelled booking cancels the job" do
      {:ok, booking} = Bookings.book(booking_attrs())
      {:ok, _booking} = Bookings.cancel(booking)

      assert {:cancel, "the booking is cancelled"} =
               perform_job(ChargeCard, %{booking_id: booking.id})
    end

    test "a stop after the charge and before mark_paid still gives one charge" do
      {:ok, booking} = Bookings.book(booking_attrs())

      {:ok, charge_id} =
        Gateway.charge(booking.card, booking.amount_cents, "booking-#{booking.id}")

      assert {:ok, %{status: "paid", charge_id: ^charge_id}} =
               perform_job(ChargeCard, %{booking_id: booking.id})

      assert Repo.aggregate(Charge, :count) == 1
    end
  end

  defmodule AtomKeys do
    use Oban.Worker

    @impl Oban.Worker
    def perform(%Oban.Job{args: %{booking_id: booking_id}}), do: {:ok, booking_id}
  end

  test "a worker that matches atom keys fails, because the args come back with string keys" do
    assert_raise FunctionClauseError, fn -> perform_job(AtomKeys, %{booking_id: 1}) end
  end

  test "an attempt has a timeout of 30 seconds" do
    assert ChargeCard.timeout(%Oban.Job{}) == 30_000
  end

  test "the worker defaults come from use Oban.Worker" do
    assert ChargeCard.__opts__() ==
             [worker: "Studio.Workers.ChargeCard", queue: :payments, max_attempts: 10]
  end
end
