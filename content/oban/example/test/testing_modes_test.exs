defmodule Studio.TestingModesTest do
  use Studio.DataCase, async: false

  alias Studio.Email

  test "manual mode writes the rows and runs nothing" do
    {:ok, booking} = Bookings.book(booking_attrs())

    assert Repo.aggregate(Oban.Job, :count) == 2
    assert Bookings.get!(booking.id).status == "pending"
  end

  test "inline mode runs each job inside Oban.insert/2, also a scheduled job, and writes no row" do
    {:ok, booking} =
      Oban.Testing.with_testing_mode(:inline, fn -> Bookings.book(booking_attrs()) end)

    assert Repo.aggregate(Oban.Job, :count) == 0
    assert Bookings.get!(booking.id).status == "paid"

    assert Repo.all(Email) |> Enum.map(& &1.subject) |> Enum.sort() ==
             ["Receipt for Yoga", "Yoga starts in two hours"]
  end

  test "perform_job fails the test when perform/1 returns a value that is not valid" do
    defmodule ReturnsNil do
      use Oban.Worker

      @impl Oban.Worker
      def perform(_job), do: nil
    end

    assert_raise ExUnit.AssertionError, ~r/Expected result to be one of/, fn ->
      perform_job(ReturnsNil, %{})
    end
  end

  test "drain_queue runs the retries without a wait when it stages the scheduled jobs" do
    {:ok, booking} = Bookings.book(booking_attrs(card: "card_flaky"))

    assert %{failure: 2, success: 1} =
             Oban.drain_queue(queue: :payments, with_scheduled: true, with_recursion: true)

    assert Bookings.get!(booking.id).status == "paid"
  end
end
