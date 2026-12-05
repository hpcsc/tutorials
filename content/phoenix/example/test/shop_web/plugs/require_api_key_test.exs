defmodule ShopWeb.Plugs.RequireApiKeyTest do
  use ShopWeb.ConnCase, async: true

  test "rejects a request without the key", %{conn: conn} do
    conn = get(conn, ~p"/api/orders")
    assert json_response(conn, 401) == %{"error" => "unauthorized"}
  end

  test "accepts a request with the key", %{conn: conn} do
    conn =
      conn
      |> put_req_header("authorization", "Bearer test-key")
      |> get(~p"/api/orders")

    assert json_response(conn, 200) == %{"data" => []}
  end
end
