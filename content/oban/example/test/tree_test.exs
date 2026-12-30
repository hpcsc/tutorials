defmodule Studio.TreeTest do
  use Studio.LiveCase, async: false

  defp children(pid) do
    for {_id, child, _type, [module]} <- Supervisor.which_children(pid), is_pid(child) do
      {module, child}
    end
  end

  test "the config of the example starts the processes of the diagram" do
    config =
      :studio
      |> Application.fetch_env!(Oban)
      |> Keyword.drop([:testing])
      |> Keyword.merge(name: {:node, "tree"}, node: "tree")

    oban = start_supervised!({Oban, config}, id: :tree)

    top = children(oban)

    assert Enum.sort(Keyword.keys(top)) ==
             Enum.sort([
               Oban.Notifiers.Postgres,
               Oban.Nursery,
               Oban.Peers.Database,
               Oban.Sonar,
               Oban.Harbor
             ])

    services = children(top[Oban.Harbor]) |> Keyword.keys() |> Enum.sort()
    assert services == Enum.sort([Oban.Stager, Oban.Cron, Oban.Pruner, Oban.Lifeline])

    nursery = children(top[Oban.Nursery])
    queues = children(nursery[DynamicSupervisor])
    assert length(queues) == 3

    for {Oban.Queues.Supervisor, queue} <- queues do
      assert children(queue) |> Keyword.keys() |> Enum.sort() ==
               Enum.sort([Task.Supervisor, Oban.Queues.Producer, Oban.Queues.Watchman])
    end
  end
end
