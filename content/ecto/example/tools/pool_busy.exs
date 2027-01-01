Logger.configure(level: :warning)

alias Shop.Repo

{:ok, pool} = Repo.start_link(name: nil, pool: DBConnection.ConnectionPool, pool_size: 2)
Process.sleep(1_000)
started = System.monotonic_time(:millisecond)
now = fn -> System.monotonic_time(:millisecond) - started end

caller = fn name, at, hold ->
  Task.async(fn ->
    Repo.put_dynamic_repo(pool)
    Process.sleep(at)
    asked = now.()

    try do
      Repo.transact(fn ->
        Repo.query!("SELECT 1")
        IO.puts("#{name} asked at #{asked} ms and got a connection at #{now.()} ms")
        Process.sleep(hold)
        {:ok, name}
      end)

      IO.puts("#{name} gave the connection back at #{now.()} ms")
    rescue
      error in DBConnection.ConnectionError ->
        IO.puts("#{name} asked at #{asked} ms and got #{inspect(error.reason)} at #{now.()} ms")
    end
  end)
end

Task.await_many(
  [
    caller.("A", 0, 1_000),
    caller.("B", 50, 9_000),
    caller.("C", 100, 9_000),
    caller.("D", 1_500, 0)
  ],
  30_000
)

Supervisor.stop(pool)
