defmodule ShopWeb.OrderJSON do
  alias Shop.Orders.Order

  def index(%{orders: orders}) do
    %{data: for(order <- orders, do: data(order))}
  end

  def show(%{order: order}) do
    %{data: data(order)}
  end

  defp data(%Order{} = order) do
    %{
      id: order.id,
      reference: order.reference,
      total: order.total
    }
  end
end
