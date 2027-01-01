defmodule ShopWeb.HelloHTML do
  use ShopWeb, :html

  def show(assigns) do
    ~H"""
    <h1>Hello, {@name}!</h1>
    """
  end
end
