defmodule Measure do
  @callers [10, 100, 500]
  @work [5, 20, 40]

  def run do
    %{
      machine: machine(),
      load: load(),
      cost: cost(),
      write_entries: write_entries(),
      race: race(),
      persistent_term: Exchange.Shared.persistent_term_update(1_000, 1_000)
    }
  end

  defp machine do
    %{
      cpu: :os.cmd(~c"sysctl -n machdep.cpu.brand_string") |> to_string() |> String.trim(),
      schedulers: System.schedulers_online(),
      elixir: System.version(),
      otp: System.otp_release()
    }
  end

  defp load do
    for design <- Exchange.Load.designs(), callers <- @callers, work <- @work do
      IO.puts("load #{design} #{callers} #{work}")
      Process.sleep(200)
      result = Exchange.Load.run(design, callers, work)
      {ok, exits} = Enum.split_with(result.callers, &(&1.outcome == :ok))

      %{
        design: design,
        callers: callers,
        work: work,
        sent_max: ms(Enum.max(Enum.map(result.callers, & &1.sent))),
        replies: ok |> Enum.map(&ms(&1.replied)) |> Enum.sort(),
        exits: exits |> Enum.map(&ms(&1.replied)) |> Enum.sort(),
        idle: ms(result.idle),
        watched: result.watched,
        max_queue: max_queue(result.samples, result.watched)
      }
    end
  end

  defp max_queue(_samples, 0), do: []

  defp max_queue(samples, watched) do
    for index <- 0..(watched - 1) do
      samples
      |> Enum.map(fn {_time, lengths} -> Enum.at(lengths, index) end)
      |> Enum.max(fn -> 0 end)
    end
  end

  defp cost do
    for row <- Exchange.Cost.measure() do
      %{id: row.id, code: row.code, ns: Float.round(row.ns, 1)}
    end
  end

  defp write_entries do
    for {mode, producers} <- [{:cast, 1}, {:call, 1}, {:call, 10}] do
      IO.puts("write_entries #{mode} #{producers}")
      result = Exchange.Load.write_entries(mode, 1_000, producers)

      %{
        mode: mode,
        producers: producers,
        messages: 1_000,
        sent: ms(result.sent),
        written: ms(result.written),
        max_queue: hd(max_queue(result.samples, 1))
      }
    end
  end

  defp race do
    total = 12 * 10_000

    %{
      processes: 12,
      increments: 10_000,
      total: total,
      lookup_insert: Exchange.Shared.counter_race(:lookup_insert, 12, 10_000),
      update_counter: Exchange.Shared.counter_race(:update_counter, 12, 10_000)
    }
  end

  defp ms(microseconds), do: Float.round(microseconds / 1_000, 1)
end

path = Path.expand("runs.json", __DIR__)
File.write!(path, JSON.encode!(Measure.run()) <> "\n")
IO.puts("wrote #{path}")
