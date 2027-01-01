defmodule ShopWeb.SupplierComponents do
  use Phoenix.Component

  attr :suppliers, :list, required: true
  slot :empty, doc: "shown when the list is empty"

  def supplier_list(assigns) do
    ~H"""
    <ul :if={@suppliers != []}>
      <li :for={supplier <- @suppliers}>{supplier.name}: {supplier.email}</li>
    </ul>
    <p :if={@suppliers == []}>{render_slot(@empty)}</p>
    """
  end
end
