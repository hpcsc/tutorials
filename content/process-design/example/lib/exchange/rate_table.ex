defmodule Exchange.RateTable do
  use GenServer

  alias Exchange.RateSource

  @table __MODULE__
  @refresh_ms :timer.minutes(1)

  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def fetch(pair) do
    case :ets.lookup(@table, pair) do
      [{^pair, rate}] -> {:ok, rate}
      [] -> {:error, :unknown_pair}
    end
  end

  @impl true
  def init(_opts) do
    :ets.new(@table, [:named_table, :protected, read_concurrency: true])
    refresh()
    {:ok, nil}
  end

  @impl true
  def handle_info(:refresh, state) do
    refresh()
    {:noreply, state}
  end

  defp refresh do
    :ets.insert(@table, RateSource.fetch_all())
    Process.send_after(self(), :refresh, @refresh_ms)
  end
end
