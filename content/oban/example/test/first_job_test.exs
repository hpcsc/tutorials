defmodule Studio.FirstJobTest do
  use Studio.LiveCase, async: false

  alias Studio.{Bookings, Email}
  alias Studio.Workers.{RefundCharge, SendWelcome}

  @config Path.expand("support/first_config.exs", __DIR__)

  defp start_first_config do
    start_node("node-a", Config.Reader.read!(@config)[:studio][Oban])
  end

  defp insert(args), do: Oban.insert({:node, "node-a"}, SendWelcome.new(args))

  test "the config of section 2 runs the first job from available to completed" do
    start_first_config()
    {:ok, job} = insert(%{email: "ana@example.com"})
    assert %{state: "available", attempt: 0, attempted_by: nil} = job

    wait_until(fn -> reload(job).state == "completed" end)

    assert %{attempt: 1, attempted_by: ["node-a", _], errors: []} = reload(job)
    assert [%{to: "ana@example.com", subject: "Welcome to the studio"}] = Repo.all(Email)
  end

  test "a job that fails waits about 17 seconds, and the next attempt completes it" do
    Application.put_env(:studio, :mail_server, :down)
    on_exit(fn -> Application.delete_env(:studio, :mail_server) end)
    start_first_config()
    {:ok, job} = insert(%{email: "ana@example.com"})

    wait_until(fn -> reload(job).state == "retryable" end)

    assert %{attempt: 1, errors: [%{"attempt" => 1, "error" => error}]} = failed = reload(job)

    assert error =~
             "** (Oban.PerformError) Studio.Workers.SendWelcome failed with {:error, :mail_server_down}"

    assert DateTime.diff(failed.scheduled_at, failed.attempted_at) in 17..18
    assert Repo.all(Email) == []

    Application.put_env(:studio, :mail_server, :up)
    Repo.update_all(where(Oban.Job, id: ^job.id), set: [scheduled_at: DateTime.utc_now()])
    wait_until(fn -> reload(job).state == "completed" end)

    assert %{attempt: 2, errors: [_]} = reload(job)
    assert [_] = Repo.all(Email)
  end

  test "mark_paid waits for a cancel that holds the row, and then sees the cancelled booking" do
    test_pid = self()

    booking =
      Repo.insert!(%Studio.Booking{
        email: "ana@example.com",
        class_name: "Yoga",
        starts_at: ~U[2027-01-10 18:00:00Z],
        amount_cents: 2500,
        card: "card_ok"
      })

    cancel =
      Task.async(fn ->
        Repo.transact(fn ->
          {:ok, cancelled} = Bookings.cancel(booking)
          send(test_pid, :row_locked)
          Process.sleep(300)
          {:ok, cancelled}
        end)
      end)

    assert_receive :row_locked, 2_000
    assert {:ok, %{status: "cancelled", charge_id: "ch_1"}} = Bookings.mark_paid(booking, "ch_1")
    assert {:ok, _cancelled} = Task.await(cancel)
    assert [%{args: %{"charge_id" => "ch_1"}}] = Repo.all(Oban.Job.query(worker: RefundCharge))
  end
end
