defmodule Studio.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Studio.Repo,
      {Oban, Application.fetch_env!(:studio, Oban)}
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Studio.Supervisor)
  end
end
