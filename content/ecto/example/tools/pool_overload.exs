Logger.configure(level: :warning)

alias Shop.Repo

{:ok, pool} =
  Repo.start_link(
    name: nil,
    pool: DBConnection.ConnectionPool,
    pool_size: 2,
    queue_target: 50,
    queue_interval: 500
  )

Process.sleep(1_000)
started = System.monotonic_time(:millisecond)

results =
  1..60
  |> Enum.map(fn caller ->
    Process.sleep(max(0, started + 25 * caller - System.monotonic_time(:millisecond)))

    Task.async(fn ->
      Repo.put_dynamic_repo(pool)
      arrived = System.monotonic_time(:millisecond) - started

      result =
        try do
          Repo.query!("SELECT pg_sleep(0.1)")
          :served
        rescue
          error in DBConnection.ConnectionError -> {:dropped, error.reason}
        end

      {caller, arrived, System.monotonic_time(:millisecond) - started, result}
    end)
  end)
  |> Task.await_many(60_000)

for {caller, arrived, ended, result} <- results do
  IO.puts("caller #{caller}\tarrived #{arrived} ms\tended #{ended} ms\t#{inspect(result)}")
end

served = Enum.count(results, fn {_, _, _, result} -> result == :served end)
IO.puts("served #{served}, dropped #{length(results) - served}")

Supervisor.stop(pool)
