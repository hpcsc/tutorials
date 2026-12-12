defmodule Exchange.UserLimit do
  use GenServer, restart: :transient

  alias Exchange.{Limit, Plans}

  @window_ms 60_000
  @idle_ms :timer.minutes(10)

  def start_link(user), do: GenServer.start_link(__MODULE__, user, name: via(user))

  def check(user), do: user |> whereis_or_start() |> GenServer.call(:check)

  defp via(user), do: {:via, Registry, {Exchange.UserRegistry, user}}

  defp whereis_or_start(user) do
    case Registry.lookup(Exchange.UserRegistry, user) do
      [{pid, _value}] -> pid
      [] -> start(user)
    end
  end

  defp start(user) do
    case DynamicSupervisor.start_child(Exchange.UserSupervisor, {__MODULE__, user}) do
      {:ok, pid} -> pid
      {:error, {:already_started, pid}} -> pid
    end
  end

  @impl true
  def init(user), do: {:ok, user, {:continue, :read_plan}}

  @impl true
  def handle_continue(:read_plan, user) do
    {:noreply, Limit.new(Plans.limit(user), @window_ms), @idle_ms}
  end

  @impl true
  def handle_call(:check, _from, limit) do
    case Limit.check(limit, System.system_time(:millisecond)) do
      {:ok, limit} -> {:reply, :ok, limit, @idle_ms}
      {:error, reason} -> {:reply, {:error, reason}, limit, @idle_ms}
    end
  end

  @impl true
  def handle_info(:timeout, limit), do: {:stop, :normal, limit}
end
