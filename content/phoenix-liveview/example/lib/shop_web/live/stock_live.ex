defmodule ShopWeb.StockLive do
  use ShopWeb, :live_view

  @topic "stock"

  def restock(quantity) do
    Phoenix.PubSub.broadcast(Shop.PubSub, @topic, {:restocked, quantity})
  end

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket), do: Phoenix.PubSub.subscribe(Shop.PubSub, @topic)

    {:ok, assign(socket, product: "Green tea", stock: 3, sold: 0)}
  end

  @impl true
  def handle_event("sell", _params, %{assigns: %{stock: stock}} = socket) when stock > 0 do
    {:noreply, socket |> update(:stock, &(&1 - 1)) |> update(:sold, &(&1 + 1))}
  end

  @impl true
  def handle_info({:restocked, quantity}, socket) do
    {:noreply, update(socket, :stock, &(&1 + quantity))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <h1>{@product}</h1>
    <p>In stock: {@stock}</p>
    <p>Sold: {@sold}</p>
    <button phx-click="sell">Sell one</button>
    """
  end
end
