defmodule Library.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Library.Repo,
      Library.App,
      Library.CatalogProjector,
      Library.LoanProcess,
      Library.LoanNotifier
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Library.Supervisor)
  end
end
