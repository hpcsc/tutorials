defmodule ShopWeb.PageControllerTest do
  use ShopWeb.ConnCase, async: true

  test "the home page links to the example pages", %{conn: conn} do
    conn = get(conn, ~p"/")
    assert html_response(conn, 200) =~ "The LiveView example"
  end

  test "the session form puts the user ID into the session", %{conn: conn} do
    conn = post(conn, ~p"/session", %{"user_id" => "1"})
    assert redirected_to(conn) == ~p"/suppliers"
    assert get_session(conn, :user_id) == 1
  end
end
