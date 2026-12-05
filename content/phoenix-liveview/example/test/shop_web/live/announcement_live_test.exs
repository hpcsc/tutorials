defmodule ShopWeb.AnnouncementLiveTest do
  use ShopWeb.ConnCase, async: false

  import Phoenix.LiveViewTest

  test "one broadcast updates every open page", %{conn: conn} do
    {:ok, first, _html} = live(conn, ~p"/announcements")
    {:ok, second, _html} = live(conn, ~p"/announcements")

    ShopWeb.AnnouncementLive.announce("Sale starts at 9")

    assert render(first) =~ "Sale starts at 9"
    assert render(second) =~ "Sale starts at 9"
  end

  test "a :tick message sets the server time", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/announcements")

    send(view.pid, :tick)

    assert render(view) =~ DateTime.utc_now(:second) |> DateTime.to_date() |> Date.to_iso8601()
  end
end
