defmodule ShopWeb.SupplierListLive do
  use ShopWeb, :live_view

  alias Shop.Inventory

  @impl true
  def mount(_params, _session, socket) do
    if connected?(socket), do: Inventory.subscribe(socket.assigns.current_user_id)

    {:ok, socket}
  end

  @impl true
  def handle_params(params, _uri, socket) do
    sort = if params["sort"] == "email", do: :email, else: :name
    suppliers = Inventory.list_suppliers(socket.assigns.current_user_id, sort)

    {:noreply,
     socket
     |> assign(:sort, sort)
     |> stream(:suppliers, suppliers, reset: true)}
  end

  @impl true
  def handle_event("delete", %{"id" => id}, socket) do
    user_id = socket.assigns.current_user_id
    supplier = Inventory.get_supplier!(user_id, id)
    {:ok, _} = Inventory.delete_supplier(user_id, supplier)

    {:noreply, stream_delete(socket, :suppliers, supplier)}
  end

  @impl true
  def handle_info({:created, supplier}, socket) do
    {:noreply, stream_insert(socket, :suppliers, supplier)}
  end

  def handle_info({:deleted, supplier}, socket) do
    {:noreply, stream_delete(socket, :suppliers, supplier)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <nav class="flex gap-4">
        <.link patch={~p"/suppliers?sort=name"} class={@sort == :name && "font-bold"}>By name</.link>
        <.link patch={~p"/suppliers?sort=email"} class={@sort == :email && "font-bold"}>By email</.link>
        <.link navigate={~p"/suppliers/new"}>New supplier</.link>
      </nav>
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
