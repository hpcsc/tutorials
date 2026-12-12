defmodule Exchange.RateServer do
  use GenServer

  alias Exchange.RateSource

  def start_link(opts), do: GenServer.start_link(__MODULE__, :ok, Keyword.take(opts, [:name]))

  def fetch(server, pair), do: GenServer.call(server, {:fetch, pair})

  @impl true
  def init(:ok), do: {:ok, %{}}

  @impl true
  def handle_call({:fetch, pair}, from, rates) do
    case Map.fetch(rates, pair) do
      {:ok, rate} ->
        {:reply, {:ok, rate}, rates}

      :error ->
        server = self()

        Task.Supervisor.start_child(Exchange.TaskSupervisor, fn ->
          result = RateSource.fetch(pair)
          GenServer.reply(from, reply(result))
          send(server, {:fetched, pair, result})
        end)

        {:noreply, rates}
    end
  end

  @impl true
  def handle_info({:fetched, pair, {:ok, rate}}, rates),
    do: {:noreply, Map.put(rates, pair, rate)}

  def handle_info({:fetched, _pair, :error}, rates), do: {:noreply, rates}

  defp reply({:ok, rate}), do: {:ok, rate}
  defp reply(:error), do: {:error, :unknown_pair}
end
