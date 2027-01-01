defmodule ShopWeb.ClockLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  test "a :tick message sets the server time", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/clock")

    send(view.pid, :tick)

    assert render(view) =~ DateTime.utc_now(:second) |> DateTime.to_date() |> Date.to_iso8601()
  end
end
