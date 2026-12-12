defmodule Exchange.AuditLog do
  use GenServer

  def start_link(opts) do
    GenServer.start_link(__MODULE__, Keyword.get(opts, :write_ms, 1), Keyword.take(opts, [:name]))
  end

  def add(server \\ __MODULE__, entry), do: GenServer.cast(server, {:add, entry})

  def add_and_wait(server \\ __MODULE__, entry), do: GenServer.call(server, {:add, entry})

  def count(server \\ __MODULE__), do: GenServer.call(server, :count, :infinity)

  @impl true
  def init(write_ms), do: {:ok, %{write_ms: write_ms, count: 0}}

  @impl true
  def handle_cast({:add, entry}, state), do: {:noreply, write(entry, state)}

  @impl true
  def handle_call({:add, entry}, _from, state), do: {:reply, :ok, write(entry, state)}
  def handle_call(:count, _from, state), do: {:reply, state.count, state}

  defp write(_entry, state) do
    Process.sleep(state.write_ms)
    %{state | count: state.count + 1}
  end
end
