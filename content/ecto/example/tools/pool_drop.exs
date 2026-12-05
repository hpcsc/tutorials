Logger.configure(level: :warning)

alias Shop.Repo

pool_size = Repo.config()[:pool_size]
Process.sleep(1_000)

holders =
  for _ <- 1..pool_size do
    Task.async(fn ->
      Repo.transact(fn ->
        Process.sleep(8_000)
        {:ok, :held}
      end)
    end)
  end

Process.sleep(50)
started = System.monotonic_time(:millisecond)

try do
  Repo.query!("SELECT 1")
  IO.puts("The query got a connection.")
rescue
  error in DBConnection.ConnectionError ->
    waited = System.monotonic_time(:millisecond) - started
    IO.puts("#{pool_size} transactions hold all connections. One more query waited #{waited} ms.")
    IO.puts("reason: #{inspect(error.reason)}")
    IO.puts(:error |> Exception.format_banner(error) |> String.split("\n") |> hd())
end

Task.await_many(holders, 20_000)
