defmodule Depot.Parcel do
  use GenServer, restart: :temporary

  @delivery_time 2_000

  def start(id), do: DynamicSupervisor.start_child(Depot.ParcelSupervisor, {__MODULE__, id})

  def start_link(id), do: GenServer.start_link(__MODULE__, id, name: via(id))

  def status(id), do: GenServer.call(via(id), :status)

  defp via(id), do: {:via, Registry, {Depot.Parcels, id}}

  @impl true
  def init(id) do
    Process.send_after(self(), :deliver, @delivery_time)
    {:ok, %{id: id, status: :in_transit}}
  end

  @impl true
  def handle_call(:status, _from, parcel), do: {:reply, parcel.status, parcel}

  @impl true
  def handle_info(:deliver, parcel), do: {:stop, :normal, %{parcel | status: :delivered}}
end
