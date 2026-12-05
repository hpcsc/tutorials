defmodule ShopWeb.StatsLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest
  import Shop.Fixtures

  setup %{conn: conn} do
    supplier_fixture(1)
    supplier_fixture(1)
    %{conn: init_test_session(conn, user_id: 1)}
  end

  test "the HTTP render shows the loading slot", %{conn: conn} do
    assert conn |> get(~p"/stats") |> html_response(200) =~ "Counting suppliers..."
  end

  test "the connected page shows the count when the task ends", %{conn: conn} do
    {:ok, view, html} = live(conn, ~p"/stats")

    assert html =~ "Counting suppliers..."
    assert render_async(view) =~ "2 suppliers"
  end
end
