defmodule ShopWeb.TrackingExamples do
  use Phoenix.Component

  def price_tag(assigns) do
    ~H"""
    <h1>{@product}</h1>
    <p>In stock: {@stock}</p>
    <p>Value: {@stock * @price}</p>
    <p>Price: {format_price(@price)}</p>
    <p>Label: {label(assigns)}</p>
    <.badge stock={@stock} />
    <.badge {assigns} />
    """
  end

  def price_tag_with_variable(assigns) do
    ~H"""
    <% value = @stock * @price %>
    <h1>{@product}</h1>
    <p>Value: {value}</p>
    """
  end

  def badge(assigns) do
    ~H"""
    <span>{@stock} left</span>
    """
  end

  defp format_price(price), do: "$#{price}"
  defp label(assigns), do: "#{assigns.product} (#{assigns.stock})"
end
