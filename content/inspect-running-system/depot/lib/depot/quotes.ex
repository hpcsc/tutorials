defmodule Depot.Quotes do
  use GenServer

  def start_link(_opts), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

  def price(request), do: GenServer.call(__MODULE__, {:price, request})

  @impl true
  def init(cache), do: {:ok, cache}

  @impl true
  def handle_call({:price, request}, _from, cache) do
    case Map.fetch(cache, request) do
      {:ok, cents} ->
        {:reply, cents, cache}

      :error ->
        cents = Depot.Rates.price(request)
        {:reply, cents, Map.put(cache, request, cents)}
    end
  end

  @impl true
  def format_status(status), do: Map.update!(status, :state, &%{entries: map_size(&1)})
end
