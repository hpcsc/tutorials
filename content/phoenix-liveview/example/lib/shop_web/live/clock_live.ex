defmodule ShopWeb.ClockLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket), do: :timer.send_interval(1000, :tick)

    {:ok, assign(socket, now: DateTime.utc_now(:second))}
  end

  @impl true
  def handle_info(:tick, socket) do
    {:noreply, assign(socket, now: DateTime.utc_now(:second))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p>Server time: {@now}</p>
    """
  end
end
