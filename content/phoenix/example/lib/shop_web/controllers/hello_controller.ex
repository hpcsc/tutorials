defmodule ShopWeb.HelloController do
  use ShopWeb, :controller

  def show(conn, %{"name" => name}) do
    render(conn, :show, name: name)
  end
end
