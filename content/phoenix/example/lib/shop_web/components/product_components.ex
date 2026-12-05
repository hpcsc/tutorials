defmodule ShopWeb.ProductComponents do
  use Phoenix.Component

  attr :products, :list, required: true
  slot :empty, doc: "shown when the list is empty"

  def product_list(assigns) do
    ~H"""
    <ul :if={@products != []}>
      <li :for={product <- @products}>{product.name}: {product.stock} in stock</li>
    </ul>
    <p :if={@products == []}>{render_slot(@empty)}</p>
    """
  end
end
