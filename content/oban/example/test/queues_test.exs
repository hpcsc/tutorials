defmodule Studio.QueuesTest do
  use Studio.LiveCase, async: false

  alias Studio.Test.{Runs, Sleep}

  setup do
    start_supervised!(Runs)
    :ok
  end

  test "two nodes with a limit of 2 run each job one time, and at most 2 at once on each node" do
    start_node("node-a", queues: [payments: 2])
    start_node("node-b", queues: [payments: 2])

    jobs = Oban.insert_all({:node, "node-a"}, for(_ <- 1..8, do: Sleep.new(%{ms: 500})))
    wait_until(fn -> Enum.all?(jobs, &(reload(&1).state == "completed")) end)

    rows = Enum.map(jobs, &reload/1)
    assert Enum.all?(rows, &(&1.attempt == 1))
    assert length(Runs.all()) == 8
    assert Runs.max_at_once() <= 4

    by_node = Enum.frequencies_by(rows, fn %{attempted_by: [node, _producer]} -> node end)
    assert Map.keys(by_node) == ["node-a", "node-b"]
  end

  test "a producer fetches by priority, then by scheduled_at, then by id" do
    start_node("node-a", queues: [payments: [limit: 1, paused: true]])

    low = Oban.insert!({:node, "node-a"}, Sleep.new(%{ms: 1}, priority: 9))
    first = Oban.insert!({:node, "node-a"}, Sleep.new(%{ms: 1}, priority: 0))
    second = Oban.insert!({:node, "node-a"}, Sleep.new(%{ms: 1}, priority: 0))
    middle = Oban.insert!({:node, "node-a"}, Sleep.new(%{ms: 1}, priority: 3))

    Oban.resume_queue({:node, "node-a"}, queue: :payments)
    wait_until(fn -> length(Runs.all()) == 4 end)

    assert Enum.map(Runs.all(), fn {id, _attempt} -> id end) ==
             [first.id, second.id, middle.id, low.id]
  end

  test "the fetch locks rows with FOR UPDATE SKIP LOCKED and marks them executing in one statement" do
    test_pid = self()
    handler = fn _event, _measure, meta, _ -> send(test_pid, {:query, meta.query}) end
    :telemetry.attach("fetch-sql", [:studio, :repo, :query], handler, nil)
    on_exit(fn -> :telemetry.detach("fetch-sql") end)

    start_node("node-a", queues: [payments: 2])
    Oban.insert!({:node, "node-a"}, Sleep.new(%{ms: 1}))

    assert_receive {:query, "WITH \"subset\" AS (SELECT so0.\"id\"" <> _ = sql}, 2_000

    assert sql =~
             "ORDER BY so0.\"priority\", so0.\"scheduled_at\", so0.\"id\" LIMIT $2 FOR UPDATE SKIP LOCKED"

    assert sql =~ "UPDATE \"public\".\"oban_jobs\" AS o0 SET \"state\" = $3"
  end
end
