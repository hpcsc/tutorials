defmodule WidgetData do
  @runs Path.expand("runs.json", __DIR__)

  def runs, do: @runs |> File.read!() |> JSON.decode!()

  def build do
    runs = runs()

    %{
      desk: desk(runs["load"]),
      cost: runs["cost"],
      race: runs["race"],
      partition: partition(runs["load"]),
      entries: runs["write_entries"]
    }
  end

  defp desk(load) do
    %{
      callers: load |> Enum.map(& &1["callers"]) |> Enum.uniq(),
      work: load |> Enum.map(& &1["work"]) |> Enum.uniq(),
      read_ms: for(work <- [5, 20, 40], do: %{work: work, ms: read_ms(load, work)}),
      runs: Enum.map(load, &compact/1)
    }
  end

  defp compact(run) do
    %{
      design: run["design"],
      callers: run["callers"],
      work: run["work"],
      sent_max: run["sent_max"],
      last: List.last(run["replies"]),
      replies: Enum.map(run["replies"], &round/1),
      exits: Enum.map(run["exits"], &round/1),
      idle: run["idle"],
      watched: run["watched"],
      max_queue: run["max_queue"],
      queues: merge_pairs(run["queues"])
    }
  end

  defp merge_pairs(queues) do
    queues
    |> Enum.chunk_every(2)
    |> Enum.map(fn [[time, lengths] | rest] ->
      [
        time,
        Enum.reduce(rest, lengths, fn [_time, other], acc -> Enum.zip_with(acc, other, &max/2) end)
      ]
    end)
  end

  def read_ms(load, work) do
    run =
      Enum.find(
        load,
        &(&1["design"] == "one_server" and &1["callers"] == 500 and &1["work"] == work)
      )

    Float.round(run["idle"] / run["callers"], 1)
  end

  defp partition(load) do
    counts =
      for users <- [100, 500], partitions <- [1, 2, 4, 8, 16] do
        by_partition = Enum.frequencies_by(1..users, &:erlang.phash2("user-#{&1}", partitions))

        %{
          users: users,
          partitions: partitions,
          counts: for(p <- 0..(partitions - 1), do: Map.get(by_partition, p, 0))
        }
      end

    %{counts: counts, read_ms: read_ms(load, 40)}
  end
end
