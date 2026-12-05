defmodule ShopWeb.StatsLive do
  use ShopWeb, :live_view

  alias Shop.Inventory

  @impl true
  def mount(_params, _session, socket) do
    user_id = socket.assigns.current_user_id

    {:ok,
     assign_async(socket, :supplier_count, fn ->
       {:ok, %{supplier_count: Inventory.count_suppliers(user_id)}}
     end)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <.async_result :let={count} assign={@supplier_count}>
      <:loading>Counting suppliers...</:loading>
      <:failed :let={_failure}>The count failed.</:failed>
      {count} suppliers
    </.async_result>
    """
  end
end
