defmodule Studio.NodeStopTest do
  use Studio.LiveCase, async: false

  alias Studio.Test.{Runs, Sleep}
  alias Studio.Workers.SendReceipt

  setup do
    start_supervised!(Runs)
    :ok
  end

  test "a stop during a job leaves the row executing, and Lifeline makes it run again" do
    start_node("node-a",
      queues: [payments: [limit: 2, paused: true]],
      lifeline: [rescue_after: 1_500, interval: 200]
    )

    start_node("node-b", queues: [payments: 2], peer: false, shutdown_grace_period: 100)

    {:ok, job} = Oban.insert({:node, "node-b"}, Sleep.new(%{ms: 1_000}))
    wait_until(fn -> reload(job).state == "executing" end)
    stop_supervised!("node-b")

    assert %{state: "executing", attempt: 1, attempted_by: ["node-b", _]} = reload(job)

    Oban.resume_queue({:node, "node-a"}, queue: :payments)
    wait_until(fn -> reload(job).state == "completed" end)

    assert %{attempt: 2, attempted_by: ["node-a", _]} = reload(job)
  end

  test "a job that ends within the grace period completes during the stop" do
    start_node("node-b", queues: [payments: 2], peer: false, shutdown_grace_period: 1_000)

    {:ok, job} = Oban.insert({:node, "node-b"}, Sleep.new(%{ms: 300}))
    wait_until(fn -> reload(job).state == "executing" end)
    stop_supervised!("node-b")

    assert %{state: "completed", attempt: 1} = reload(job)
  end

  test "a node that stops fetches no more jobs while it waits for the job that runs" do
    start_node("node-b", queues: [payments: 2], peer: false, shutdown_grace_period: 2_000)

    {:ok, running} = Oban.insert({:node, "node-b"}, Sleep.new(%{ms: 600}))
    wait_until(fn -> reload(running).state == "executing" end)

    late =
      Task.async(fn ->
        Process.sleep(200)
        Oban.insert!({:node, "node-b"}, Sleep.new(%{ms: 1}))
      end)

    stop_supervised!("node-b")

    assert %{state: "completed", attempt: 1} = reload(running)
    assert %{state: "available", attempt: 0} = reload(Task.await(late))
  end

  test "a rescue_after shorter than the job runs two attempts of the job at the same time" do
    start_node("node-a", queues: [payments: 2], lifeline: [rescue_after: 300, interval: 100])
    wait_until(fn -> Oban.Peer.leader?(Oban.config({:node, "node-a"})) end)

    {:ok, _job} = Oban.insert({:node, "node-a"}, Sleep.new(%{ms: 3_000}))
    wait_until(fn -> length(Runs.all()) >= 2 end)

    assert Runs.max_at_once() == 2
    assert [{_, 1}, {_, 2} | _] = Runs.all()
  end

  test "a unique insert that meets the lock of another transaction returns a conflict without a job" do
    start_node("node-a", queues: [])
    test_pid = self()

    holder =
      Task.async(fn ->
        Repo.transact(fn ->
          {:ok, %{conflict?: false}} =
            Oban.insert({:node, "node-a"}, SendReceipt.new(%{booking_id: 7}))

          send(test_pid, :inserted)

          receive do
            :roll_back -> {:error, :rolled_back}
          end
        end)
      end)

    assert_receive :inserted, 2_000

    {:ok, second} = Oban.insert({:node, "node-a"}, SendReceipt.new(%{booking_id: 7}))
    assert second.conflict?
    assert second.id == nil

    send(holder.pid, :roll_back)
    assert {:error, :rolled_back} = Task.await(holder)
    assert Repo.aggregate(Oban.Job, :count) == 0
  end
end
