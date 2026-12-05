defmodule ShopWeb.SupplierFormLive do
  use ShopWeb, :live_view

  alias Shop.Inventory
  alias Shop.Inventory.Supplier

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, form: to_form(Inventory.change_supplier(%Supplier{})))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash}>
      <.form for={@form} id="supplier-form" phx-change="validate" phx-submit="save">
        <.input field={@form[:name]} label="Name" phx-debounce="300" />
        <.input field={@form[:email]} type="email" label="Email" phx-debounce="blur" />
        <.button phx-disable-with="Saving...">Save</.button>
      </.form>
    </Layouts.app>
    """
  end

  @impl true
  def handle_event("validate", %{"supplier" => params}, socket) do
    changeset = Inventory.change_supplier(%Supplier{}, params)
    {:noreply, assign(socket, form: to_form(changeset, action: :validate))}
  end

  def handle_event("save", %{"supplier" => params}, socket) do
    case Inventory.create_supplier(socket.assigns.current_user_id, params) do
      {:ok, _supplier} ->
        {:noreply,
         socket
         |> put_flash(:info, "Supplier created.")
         |> push_navigate(to: ~p"/suppliers")}

      {:error, changeset} ->
        {:noreply, assign(socket, form: to_form(changeset))}
    end
  end
end
