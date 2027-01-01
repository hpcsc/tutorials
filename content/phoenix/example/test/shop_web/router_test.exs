defmodule ShopWeb.RouterTest do
  use ExUnit.Case, async: true

  test "route_info shows the route that matches a method and a path" do
    assert Phoenix.Router.route_info(ShopWeb.Router, "GET", "/suppliers/7", "localhost") == %{
             log: :debug,
             plug: ShopWeb.SupplierController,
             route: "/suppliers/:id",
             plug_opts: :show,
             pipe_through: [:browser],
             path_params: %{"id" => "7"}
           }
  end

  test "route_info returns :error for a path with no route" do
    assert Phoenix.Router.route_info(ShopWeb.Router, "GET", "/nope", "localhost") == :error
  end

  test "the router has 28 routes in the test environment" do
    assert length(ShopWeb.Router.__routes__()) == 28
  end

  test "a live route is a GET route to the LiveView module" do
    assert %{plug: Phoenix.LiveView.Plug, pipe_through: [:browser, :require_authenticated_user]} =
             Phoenix.Router.route_info(ShopWeb.Router, "GET", "/products", "localhost")
  end
end
