defmodule OrderNumbers do
  use GenServer

  def start_link(first), do: GenServer.start_link(__MODULE__, first)

  def next(server), do: GenServer.call(server, :next)

  @impl true
  def init(first), do: {:ok, first}

  @impl true
  def handle_call(:next, _from, number), do: {:reply, number, number + 1}
end
