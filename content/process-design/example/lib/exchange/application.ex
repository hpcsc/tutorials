defmodule Exchange.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      {Task.Supervisor, name: Exchange.TaskSupervisor},
      Exchange.RateTable,
      Exchange.LimitTable,
      {Exchange.LimitServer, name: Exchange.LimitServer},
      {PartitionSupervisor,
       child_spec: Exchange.LimitServer, name: Exchange.LimitPartitions, partitions: 8},
      Exchange.Users,
      {Exchange.AuditLog, name: Exchange.AuditLog}
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Exchange.Supervisor)
  end
end
