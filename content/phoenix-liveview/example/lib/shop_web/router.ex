defmodule ShopWeb.Router do
  use ShopWeb, :router

  pipeline :browser do
    plug :accepts, ["html"]
    plug :fetch_session
    plug :fetch_live_flash
    plug :put_root_layout, html: {ShopWeb.Layouts, :root}
    plug :protect_from_forgery
    plug :put_secure_browser_headers
  end

  scope "/", ShopWeb do
    pipe_through :browser

    get "/", PageController, :home
    post "/session", SessionController, :create

    live "/counter", CounterLive
    live "/stock", StockLive
    live "/announcements", AnnouncementLive
    live "/ratings", RatingLive
    live "/shipment", ShipmentLive
    live "/logo", LogoUploadLive

    live_session :user, on_mount: {ShopWeb.UserAuth, :require_user} do
      live "/suppliers", SupplierListLive
      live "/suppliers/new", SupplierFormLive
      live "/stats", StatsLive
    end
  end
end
