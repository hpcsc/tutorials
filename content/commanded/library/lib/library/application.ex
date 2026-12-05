defmodule Library.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Library.Repo,
      Library.App,
      Library.Lending.CatalogProjector,
      Library.Lending.LoanProcess,
      Library.Lending.LoanRefusalNotifier
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Library.Supervisor)
  end
end
