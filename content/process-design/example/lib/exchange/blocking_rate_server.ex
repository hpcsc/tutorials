defmodule Exchange.BlockingRateServer do
  use GenServer

  alias Exchange.RateSource

  def start_link(opts), do: GenServer.start_link(__MODULE__, :ok, Keyword.take(opts, [:name]))

  def fetch(server, pair), do: GenServer.call(server, {:fetch, pair})

  @impl true
  def init(:ok), do: {:ok, %{}}

  @impl true
  def handle_call({:fetch, pair}, _from, rates) do
    case Map.fetch(rates, pair) do
      {:ok, rate} ->
        {:reply, {:ok, rate}, rates}

      :error ->
        case RateSource.fetch(pair) do
          {:ok, rate} -> {:reply, {:ok, rate}, Map.put(rates, pair, rate)}
          :error -> {:reply, {:error, :unknown_pair}, rates}
        end
    end
  end
end
