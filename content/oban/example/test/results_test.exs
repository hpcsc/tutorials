defmodule Studio.ResultsTest do
  use Studio.LiveCase, async: false

  import ExUnit.CaptureLog

  alias Studio.Test.Probe

  defp run(return) do
    {:ok, job} = Oban.insert({:node, "node-a"}, Probe.new(%{return: return}))
    wait_until(fn -> reload(job).state not in ["available", "executing"] end)
    reload(job)
  end

  defp seconds_until(job), do: DateTime.diff(job.scheduled_at, DateTime.utc_now())

  defp first_line(%Oban.Job{errors: [error]}), do: error["error"] |> String.split("\n") |> hd()

  setup do
    start_node("node-a", queues: [payments: 5])
    :ok
  end

  test "ok and an ok tuple complete the job" do
    for return <- ["ok", "ok_value"] do
      assert %{state: "completed", attempt: 1, errors: []} = run(return)
    end
  end

  test "an error tuple, an exception, an exit, a throw and a timeout make the job retryable" do
    expected = %{
      "error" =>
        "** (Oban.PerformError) Studio.Test.Probe failed with {:error, :gateway_timeout}",
      "raise" => "** (ArgumentError) bad card",
      "exit" => "** (Oban.CrashError) ** (exit) :boom",
      "throw" => "** (Oban.CrashError) ** (throw) :oops",
      "timeout" => "** (Oban.TimeoutError) Studio.Test.Probe timed out after 100ms"
    }

    for {return, error} <- expected do
      job = run(return)

      assert %{state: "retryable", attempt: 1} = job
      assert first_line(job) == error
      assert seconds_until(job) in 15..18
    end
  end

  test "a cancel tuple cancels the job and records the reason" do
    job = run("cancel")

    assert %{state: "cancelled", attempt: 1} = job

    assert first_line(job) ==
             "** (Oban.PerformError) Studio.Test.Probe failed with {:cancel, :card_declined}"
  end

  test "a snooze schedules the job again, gives back the attempt and counts the snooze" do
    job = run("snooze")

    assert %{state: "scheduled", attempt: 0, errors: [], meta: %{"snoozed" => 1}} = job
    assert seconds_until(job) in 28..30
  end

  test "an error at the last attempt discards the job" do
    {:ok, job} = Oban.insert({:node, "node-a"}, Probe.new(%{return: "error"}, max_attempts: 1))
    wait_until(fn -> reload(job).state == "discarded" end)

    assert %{state: "discarded", attempt: 1, max_attempts: 1} = reload(job)
  end

  test "an unknown return value completes the job and logs a warning" do
    log =
      capture_log(fn ->
        for return <- ["atom_error", "nil"] do
          assert %{state: "completed", errors: []} = run(return)
        end
      end)

    assert log =~ "The job will be considered a success"
  end
end
