defmodule ShopWeb.RatingComponent do
  use ShopWeb, :live_component

  @impl true
  def mount(socket), do: {:ok, assign(socket, stars: 0)}

  @impl true
  def render(assigns) do
    ~H"""
    <div id={@id}>
      <span>{@label}: {@stars} stars</span>
      <button phx-click="rate" phx-target={@myself}>Add a star</button>
    </div>
    """
  end

  @impl true
  def handle_event("rate", _params, socket) do
    {:noreply, update(socket, :stars, &min(&1 + 1, 5))}
  end
end
