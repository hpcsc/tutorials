defmodule ShopWeb.RatingLive do
  use ShopWeb, :live_view

  @impl true
  def render(assigns) do
    ~H"""
    <.live_component module={ShopWeb.RatingComponent} id="speed" label="Speed" />
    <.live_component module={ShopWeb.RatingComponent} id="price" label="Price" />
    """
  end
end
