defmodule Studio.UniqueTest do
  use Studio.DataCase, async: false

  alias Studio.Workers.SendReceipt

  test "the receipt compares only the booking id of the args, in all states except cancelled and discarded" do
    {:ok, first} = Oban.insert(SendReceipt.new(%{booking_id: 7}))
    Repo.update_all(Oban.Job, set: [state: "completed"])

    {:ok, second} = Oban.insert(SendReceipt.new(%{booking_id: 7, note: "again"}))

    assert second.conflict?
    assert second.id == first.id
  end

  test "without the unique option, two inserts send two receipts for one booking" do
    {:ok, booking} = Bookings.book(booking_attrs())
    receipt = SendReceipt.new(%{booking_id: booking.id}, unique: false)

    for _insert <- 1..2, do: {:ok, %{conflict?: false}} = Oban.insert(receipt)

    assert %{success: 2} = Oban.drain_queue(queue: :mailers)

    assert ["Receipt for Yoga", "Receipt for Yoga"] =
             Repo.all(Studio.Email) |> Enum.map(& &1.subject)
  end

  test "a cancelled or discarded first job lets a second job in" do
    for state <- ["cancelled", "discarded"] do
      {:ok, first} = Oban.insert(SendReceipt.new(%{booking_id: 7}))
      Repo.update_all(Oban.Job, set: [state: state])

      {:ok, second} = Oban.insert(SendReceipt.new(%{booking_id: 7}))

      refute second.conflict?
      refute second.id == first.id
      Repo.delete_all(Oban.Job)
    end
  end

  test "a job with the same args in another booking is not a duplicate" do
    {:ok, _first} = Oban.insert(SendReceipt.new(%{booking_id: 7}))
    {:ok, other} = Oban.insert(SendReceipt.new(%{booking_id: 8}))

    refute other.conflict?
  end

  test "the default unique options compare args, queue and worker for 60 seconds" do
    changeset = Oban.Job.new(%{id: 1}, worker: SendReceipt, unique: [timestamp: :inserted_at])

    assert changeset.changes.unique == %{
             fields: [:args, :queue, :worker],
             keys: [],
             period: 60,
             states: [:suspended, :available, :scheduled, :executing, :retryable, :completed],
             timestamp: :inserted_at
           }
  end

  test "unique: true has no period" do
    changeset = Oban.Job.new(%{id: 1}, worker: SendReceipt, unique: true)

    assert changeset.changes.unique.period == :infinity
  end
end
