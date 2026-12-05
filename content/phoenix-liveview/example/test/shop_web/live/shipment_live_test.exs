defmodule ShopWeb.ShipmentLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  test "the JS command is JSON in the phx-click attribute", %{conn: conn} do
    {:ok, _view, html} = live(conn, ~p"/shipment")

    assert html =~ ~s(phx-click="[[&quot;toggle&quot;,{&quot;to&quot;:&quot;#details&quot;}]]")
  end

  test "the colocated hook gets the name of the module as a prefix", %{conn: conn} do
    {:ok, _view, html} = live(conn, ~p"/shipment")

    assert html =~ ~s(phx-hook="ShopWeb.ShipmentLive.LocalTime")
  end
end
