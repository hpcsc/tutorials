defmodule Exchange.Users do
  use Supervisor

  def start_link(opts), do: Supervisor.start_link(__MODULE__, opts, name: __MODULE__)

  @impl true
  def init(_opts) do
    children = [
      {Registry, keys: :unique, name: Exchange.UserRegistry},
      {DynamicSupervisor, name: Exchange.UserSupervisor}
    ]

    Supervisor.init(children, strategy: :rest_for_one)
  end
end
