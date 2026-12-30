defmodule Studio.WidgetDataTest do
  use Studio.LiveCase, async: false

  import ExUnit.CaptureLog

  alias Studio.Test.Probe

  @app Path.expand("../../app.js", __DIR__)

  defp data(name) do
    [_line, json] = Regex.run(~r/^const #{name} = (.*);$/m, File.read!(@app))
    JSON.decode!(json)
  end

  test "the args widget shows the real round trip of each map through the table" do
    for widget <- data("ARGS") do
      {args, _binding} = Code.eval_string(widget["input"])
      changeset = Studio.Workers.ChargeCard.new(args)

      if widget["error"] do
        error = assert_raise Protocol.UndefinedError, fn -> Oban.insert(changeset) end
        [first_line | _] = String.split(Exception.message(error), "\n")
        assert widget["error"] == "** (Protocol.UndefinedError) " <> first_line
      else
        {:ok, job} = Oban.insert(changeset)
        assert inspect(Repo.reload!(job).args) == widget["back"]

        %{rows: [[stored]]} =
          Repo.query!("SELECT args::text FROM oban_jobs WHERE id = $1", [job.id])

        assert stored == widget["stored"]
      end
    end
  end

  test "the result widget shows the row that a real queue writes after each return value" do
    test_pid = self()

    :telemetry.attach_many(
      "widget-results",
      [[:oban, :job, :stop], [:oban, :job, :exception]],
      fn event, _measure, meta, _ -> send(test_pid, {:event, meta.job.id, event}) end,
      nil
    )

    on_exit(fn -> :telemetry.detach("widget-results") end)
    start_node("node-a", queues: [payments: [limit: 20, paused: true]])

    cases =
      for widget <- data("RESULTS"), attempt <- ["first", "last"] do
        {:ok, job} = Oban.insert({:node, "node-a"}, Probe.new(%{return: widget["id"]}))
        if attempt == "last", do: Repo.update_all(where(Oban.Job, id: ^job.id), set: [attempt: 2])
        {widget[attempt], job}
      end

    Oban.resume_queue({:node, "node-a"}, queue: :payments)

    capture_log(fn ->
      wait_until(fn ->
        Enum.all?(cases, fn {_, job} -> reload(job).state not in ~w(available executing) end)
      end)
    end)

    for {expected, job} <- cases do
      row =
        wait_until(fn ->
          (row = reload(job)) && row.state not in ~w(available executing) && row
        end)

      seconds = DateTime.diff(row.scheduled_at, DateTime.utc_now())

      next =
        cond do
          row.state == "retryable" and seconds in 14..18 -> "after 17 to 18 s"
          row.state == "scheduled" and seconds in 27..30 -> "after 30 s"
          true -> "none"
        end

      errors =
        case row.errors do
          [] -> "none"
          errors -> errors |> List.last() |> Map.fetch!("error") |> String.split("\n") |> hd()
        end

      assert_receive {:event, id, event} when id == job.id, 2_000

      assert %{
               "state" => row.state,
               "attempt" => "#{row.attempt} of #{row.max_attempts}",
               "next" => next,
               "errors" => errors,
               "meta" => inspect(row.meta),
               "event" => inspect(event)
             } == expected
    end
  end
end
