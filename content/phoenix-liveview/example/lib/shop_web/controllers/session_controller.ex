defmodule ShopWeb.SessionController do
  use ShopWeb, :controller

  def create(conn, %{"user_id" => user_id}) do
    conn
    |> put_session(:user_id, String.to_integer(user_id))
    |> redirect(to: ~p"/suppliers")
  end
end
