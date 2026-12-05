defmodule ShopWeb.RatingLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  test "each component keeps its own state", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/ratings")

    view |> element("#speed button") |> render_click()
    html = view |> element("#speed button") |> render_click()

    assert html =~ "Speed: 2 stars"
    assert html =~ "Price: 0 stars"
  end

  test "an event without phx-target goes to the LiveView, not to the component", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/ratings")
    Process.flag(:trap_exit, true)

    assert {{:undef, [{ShopWeb.RatingLive, :handle_event, ["rate", %{}, _socket], _} | _]}, _call} =
             catch_exit(render_click(view, "rate"))
  end
end
