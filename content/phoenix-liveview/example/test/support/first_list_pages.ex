defmodule ShopWeb.FirstListPages.AssignPage do
  use ShopWeb, :live_view

  alias Shop.Inventory

  on_mount {ShopWeb.UserAuth, :require_user}

  @impl true
  def mount(_params, _session, socket) do
    user_id = socket.assigns.current_user_id

    {:ok, assign(socket, suppliers: Inventory.list_suppliers(user_id, :name))}
  end

  @impl true
  def handle_event("delete", %{"id" => id}, socket) do
    user_id = socket.assigns.current_user_id
    supplier = Inventory.get_supplier!(user_id, id)
    {:ok, _} = Inventory.delete_supplier(user_id, supplier)

    {:noreply, assign(socket, suppliers: Inventory.list_suppliers(user_id, :name))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <ul>
        <li :for={supplier <- @suppliers}>
          {supplier.name} ({supplier.email})
          <button phx-click="delete" phx-value-id={supplier.id}>Delete</button>
        </li>
      </ul>
    </Layouts.app>
    """
  end
end

defmodule ShopWeb.FirstListPages.StreamPage do
  use ShopWeb, :live_view

  alias Shop.Inventory

  on_mount {ShopWeb.UserAuth, :require_user}

  @impl true
  def mount(_params, _session, socket) do
    user_id = socket.assigns.current_user_id

    {:ok, stream(socket, :suppliers, Inventory.list_suppliers(user_id, :name))}
  end

  @impl true
  def handle_event("delete", %{"id" => id}, socket) do
    user_id = socket.assigns.current_user_id
    supplier = Inventory.get_supplier!(user_id, id)
    {:ok, _} = Inventory.delete_supplier(user_id, supplier)

    {:noreply, stream_delete(socket, :suppliers, supplier)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <ul id="suppliers" phx-update="stream">
        <li :for={{dom_id, supplier} <- @streams.suppliers} id={dom_id}>
          {supplier.name} ({supplier.email})
          <button phx-click="delete" phx-value-id={supplier.id}>Delete</button>
        </li>
      </ul>
    </Layouts.app>
    """
  end
end
