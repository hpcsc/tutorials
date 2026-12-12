defmodule Depot.RateTable do
  use GenServer

  @table :depot_rates
  @refresh_every :timer.minutes(1)

  def start_link(path), do: GenServer.start_link(__MODULE__, path, name: __MODULE__)

  def rate(city), do: :ets.lookup_element(@table, city, 2)

  @impl true
  def init(path) do
    :ets.new(@table, [:named_table, read_concurrency: true])
    :ets.insert(@table, Depot.Rates.default())
    send(self(), :refresh)
    {:ok, %{path: path, loaded_at: nil, failures: 0}}
  end

  @impl true
  def handle_info(:refresh, state) do
    case File.read(state.path) do
      {:ok, csv} ->
        :ets.insert(@table, Depot.Rates.parse(csv))
        Process.send_after(self(), :refresh, @refresh_every)
        {:noreply, %{state | loaded_at: DateTime.utc_now(), failures: 0}}

      {:error, _reason} ->
        send(self(), :refresh)
        {:noreply, %{state | failures: state.failures + 1}}
    end
  end
end
