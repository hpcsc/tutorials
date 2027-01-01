defmodule ShopWeb.CounterLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  test "the HTTP render shows the count before the WebSocket connects", %{conn: conn} do
    conn = get(conn, ~p"/counter")
    assert html_response(conn, 200) =~ "Count: 0"
  end

  test "a click adds one to the count", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/counter")

    assert view |> element("button", "Add one") |> render_click() =~ "Count: 1"
    assert view |> element("button", "Add one") |> render_click() =~ "Count: 2"
  end

  test "a click on the second button adds the amount from the event", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/counter")

    assert view |> element("button", "Add ten") |> render_click() =~ "Count: 10"
  end
end
