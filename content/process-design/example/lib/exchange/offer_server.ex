defmodule Exchange.OfferServer do
  use GenServer

  alias Exchange.Offer

  def start_link(offer), do: GenServer.start_link(__MODULE__, offer)

  def total(pid), do: GenServer.call(pid, :total)

  def expired?(pid, now_ms), do: GenServer.call(pid, {:expired?, now_ms})

  @impl true
  def init(offer), do: {:ok, offer}

  @impl true
  def handle_call(:total, _from, offer), do: {:reply, Offer.total(offer), offer}

  def handle_call({:expired?, now_ms}, _from, offer),
    do: {:reply, Offer.expired?(offer, now_ms), offer}
end
