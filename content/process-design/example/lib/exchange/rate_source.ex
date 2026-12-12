defmodule Exchange.RateSource do
  @rates %{
    {"EUR", "USD"} => 10_850,
    {"USD", "EUR"} => 9_217,
    {"GBP", "USD"} => 12_710,
    {"USD", "GBP"} => 7_868,
    {"USD", "JPY"} => 1_502_300,
    {"AUD", "USD"} => 6_540
  }

  def pairs, do: Map.keys(@rates)

  def fetch(pair) do
    Process.sleep(Application.get_env(:exchange, :source_ms, 20))
    Map.fetch(@rates, pair)
  end

  def fetch_all do
    pairs()
    |> Task.async_stream(&{&1, fetch(&1)},
      max_concurrency: 4,
      timeout: 2_000,
      on_timeout: :kill_task
    )
    |> Enum.flat_map(fn
      {:ok, {pair, {:ok, rate}}} -> [{pair, rate}]
      _failed -> []
    end)
  end
end
