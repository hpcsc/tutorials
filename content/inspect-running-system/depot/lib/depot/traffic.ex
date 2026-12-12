defmodule Depot.Traffic do
  use GenServer

  @cities ["MEL", "BNE", "PER", "ADL"]

  def start_link(every), do: GenServer.start_link(__MODULE__, every, name: __MODULE__)

  def ship(number) do
    id = "P#{number}"
    {:ok, _pid} = Depot.Parcel.start(id)

    request = %{
      from: "SYD",
      to: Enum.at(@cities, rem(number, 4)),
      grams: 250 * (1 + rem(number, 8)),
      at: DateTime.utc_now()
    }

    cents = Depot.Quotes.price(request)
    Depot.Mailer.notify(id, cents)
    id
  end

  @impl true
  def init(nil), do: :ignore

  def init(every) do
    {:ok, _timer} = :timer.send_interval(every, :ship)
    {:ok, %{every: every, shipped: 0}}
  end

  @impl true
  def handle_info(:ship, state) do
    ship(state.shipped + 1)
    {:noreply, %{state | shipped: state.shipped + 1}}
  end
end
