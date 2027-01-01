defmodule ShopWeb.SupplierComponentsTest do
  use ExUnit.Case, async: true

  import Phoenix.LiveViewTest
  import ShopWeb.SupplierComponents

  test "lists each supplier with its email" do
    html =
      render_component(&supplier_list/1,
        suppliers: [
          %{name: "Acme", email: "sales@acme.test"},
          %{name: "Bolt", email: "hello@bolt.test"}
        ],
        empty: []
      )

    assert html =~ "Acme: sales@acme.test"
    assert html =~ "Bolt: hello@bolt.test"
  end

  test "shows the empty slot when the list is empty" do
    html =
      render_component(&supplier_list/1,
        suppliers: [],
        empty: [%{__slot__: :empty, inner_block: fn _, _ -> "No suppliers yet." end}]
      )

    assert html =~ "No suppliers yet."
    refute html =~ "<ul"
  end
end
