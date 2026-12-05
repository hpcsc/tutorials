defmodule ShopWeb.MemoryPages do
  alias Shop.Inventory.Supplier

  def suppliers(count) do
    for id <- 1..count//1 do
      %Supplier{id: id, name: "Supplier #{id}", email: "supplier#{id}@example.com", user_id: 1}
    end
  end
end

defmodule ShopWeb.MemoryPages.StreamPage do
  use ShopWeb, :live_view

  def mount(_params, %{"count" => count}, socket) do
    {:ok, stream(socket, :suppliers, ShopWeb.MemoryPages.suppliers(count))}
  end

  def render(assigns) do
    ~H"""
    <ul id="suppliers" phx-update="stream">
      <li :for={{dom_id, supplier} <- @streams.suppliers} id={dom_id}>
        {supplier.name} ({supplier.email})
      </li>
    </ul>
    """
  end
end

defmodule ShopWeb.MemoryPages.AssignPage do
  use ShopWeb, :live_view

  def mount(_params, %{"count" => count}, socket) do
    {:ok, assign(socket, :suppliers, ShopWeb.MemoryPages.suppliers(count))}
  end

  def render(assigns) do
    ~H"""
    <ul id="suppliers">
      <li :for={supplier <- @suppliers} id={"suppliers-#{supplier.id}"}>
        {supplier.name} ({supplier.email})
      </li>
    </ul>
    """
  end
end
