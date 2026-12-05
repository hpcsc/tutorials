defmodule ShopWeb.ProductComponentsTest do
  use ExUnit.Case, async: true

  import Phoenix.LiveViewTest
  import ShopWeb.ProductComponents

  test "lists each product with its stock" do
    html =
      render_component(&product_list/1,
        products: [%{name: "Lamp", stock: 3}, %{name: "Desk", stock: 0}],
        empty: []
      )

    assert html =~ "Lamp: 3 in stock"
    assert html =~ "Desk: 0 in stock"
  end

  test "shows the empty slot when the list is empty" do
    html =
      render_component(&product_list/1,
        products: [],
        empty: [%{__slot__: :empty, inner_block: fn _, _ -> "No products yet." end}]
      )

    assert html =~ "No products yet."
    refute html =~ "<ul"
  end
end
