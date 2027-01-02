defmodule ShopWeb.HelloControllerTest do
  use ShopWeb.ConnCase, async: true

  test "the page shows the name from the path", %{conn: conn} do
    conn = get(conn, "/hello/ann")

    assert conn.method == "GET"
    assert conn.request_path == "/hello/ann"
    assert conn.params == %{"name" => "ann"}
    assert conn.assigns.name == "ann"
    assert conn.status == 200
    assert html_response(conn, 200) =~ ~r{<h1[^>]*>Hello, ann!</h1>}
  end

  test "the name of the controller selects the HTML module", %{conn: conn} do
    conn = get(conn, "/hello/ann")

    assert Phoenix.Controller.view_module(conn, "html") == ShopWeb.HelloHTML
  end

  test "a name from the path is escaped", %{conn: conn} do
    conn = get(conn, "/hello/%3Cb%3E")

    assert html_response(conn, 200) =~ "Hello, &lt;b&gt;!"
  end

  test "the router sends the path to the controller action" do
    assert %{plug: ShopWeb.HelloController, plug_opts: :show, path_params: %{"name" => "ann"}} =
             Phoenix.Router.route_info(ShopWeb.Router, "GET", "/hello/ann", "localhost")
  end
end
