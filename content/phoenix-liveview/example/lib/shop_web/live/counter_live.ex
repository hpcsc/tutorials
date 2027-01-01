defmodule ShopWeb.CounterLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, count: 0)}
  end

  @impl true
  def handle_event("increment", _params, socket) do
    {:noreply, update(socket, :count, &(&1 + 1))}
  end

  def handle_event("add", %{"amount" => amount}, socket) do
    {:noreply, update(socket, :count, &(&1 + String.to_integer(amount)))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p>Count: {@count}</p>
    <button phx-click="increment">Add one</button>
    <button phx-click="add" phx-value-amount="10">Add ten</button>
    """
  end
end
