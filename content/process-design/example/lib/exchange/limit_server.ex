defmodule Exchange.LimitServer do
  use GenServer

  alias Exchange.{Limit, Plans}

  @window_ms 60_000

  def start_link(opts), do: GenServer.start_link(__MODULE__, :ok, Keyword.take(opts, [:name]))

  def check(server \\ __MODULE__, user), do: GenServer.call(server, {:check, user})

  @impl true
  def init(:ok), do: {:ok, %{}}

  @impl true
  def handle_call({:check, user}, _from, limits) do
    limit = Map.get_lazy(limits, user, fn -> Limit.new(Plans.limit(user), @window_ms) end)

    case Limit.check(limit, System.system_time(:millisecond)) do
      {:ok, limit} -> {:reply, :ok, Map.put(limits, user, limit)}
      {:error, reason} -> {:reply, {:error, reason}, limits}
    end
  end
end
