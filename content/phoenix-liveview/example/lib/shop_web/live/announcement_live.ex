defmodule ShopWeb.AnnouncementLive do
  use ShopWeb, :live_view

  @topic "announcements"

  def announce(text) do
    Phoenix.PubSub.broadcast(Shop.PubSub, @topic, {:announcement, text})
  end

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket) do
      Phoenix.PubSub.subscribe(Shop.PubSub, @topic)
      :timer.send_interval(1000, :tick)
    end

    {:ok, assign(socket, latest: "No news yet.", now: DateTime.utc_now(:second))}
  end

  @impl true
  def handle_info({:announcement, text}, socket) do
    {:noreply, assign(socket, latest: text)}
  end

  def handle_info(:tick, socket) do
    {:noreply, assign(socket, now: DateTime.utc_now(:second))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p id="latest">{@latest}</p>
    <p id="clock">Server time: {@now}</p>
    """
  end
end
