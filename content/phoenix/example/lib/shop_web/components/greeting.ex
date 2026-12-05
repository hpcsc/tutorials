defmodule ShopWeb.Greeting do
  use Phoenix.Component

  def greeting(assigns) do
    ~H"<p>Hello {@name}</p>"
  end
end
