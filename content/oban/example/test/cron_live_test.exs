defmodule Studio.CronLiveTest do
  use Studio.LiveCase, async: false

  alias Studio.Workers.DailyReport

  test "the leader inserts a normal job with the cron flag and the expression in meta" do
    start_node("node-a", queues: [], cron: [crontab: [{"* * * * *", DailyReport}]])
    wait_until(fn -> Oban.Peer.leader?(Oban.config({:node, "node-a"})) end)

    cron = Oban.Registry.whereis({:node, "node-a"}, {:plugin, Oban.Cron})
    send(cron, :evaluate)
    wait_until(fn -> Repo.aggregate(Oban.Job, :count) == 1 end)

    assert [%Oban.Job{state: "available", worker: "Studio.Workers.DailyReport", meta: meta}] =
             Repo.all(Oban.Job)

    assert %{"cron" => true, "cron_expr" => "* * * * *", "cron_tz" => "Etc/UTC"} = meta
  end

  test "a node that is not the leader inserts nothing" do
    start_node("node-b", queues: [], peer: false, cron: [crontab: [{"* * * * *", DailyReport}]])

    cron = Oban.Registry.whereis({:node, "node-b"}, {:plugin, Oban.Cron})
    send(cron, :evaluate)
    Process.sleep(200)

    assert Repo.aggregate(Oban.Job, :count) == 0
  end
end
