defmodule Depot.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      {Registry, keys: :unique, name: Depot.Parcels},
      {DynamicSupervisor, name: Depot.ParcelSupervisor},
      {Depot.RateTable, Application.fetch_env!(:depot, :rates_path)},
      Depot.Quotes,
      Depot.Mailer,
      {Depot.Traffic, Application.fetch_env!(:depot, :traffic_every)}
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Depot.Supervisor)
  end
end
