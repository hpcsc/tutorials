defmodule Greeter.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [{Counter, 0}]
    Supervisor.start_link(children, strategy: :one_for_one, name: Greeter.Supervisor)
  end
end
