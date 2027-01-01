defmodule Shop.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      {Counter, 0},
      {DynamicSupervisor, name: Shop.CartSupervisor}
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Shop.Supervisor)
  end
end
