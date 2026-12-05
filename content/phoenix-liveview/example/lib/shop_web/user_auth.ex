defmodule ShopWeb.UserAuth do
  use ShopWeb, :verified_routes

  def on_mount(:require_user, _params, session, socket) do
    case session["user_id"] do
      nil -> {:halt, Phoenix.LiveView.redirect(socket, to: ~p"/")}
      user_id -> {:cont, Phoenix.Component.assign(socket, :current_user_id, user_id)}
    end
  end
end
