defmodule Studio.LiveCase do
  use ExUnit.CaseTemplate

  alias Ecto.Adapters.SQL.Sandbox
  alias Studio.Repo

  using do
    quote do
      import Ecto.Query
      import Studio.LiveCase

      alias Studio.Repo
    end
  end

  setup do
    Sandbox.mode(Repo, :auto)
    clean()

    on_exit(fn ->
      clean()
      Sandbox.mode(Repo, :manual)
    end)
  end

  def clean do
    Repo.query!("TRUNCATE oban_jobs, oban_peers, bookings, charges, refunds, gateway_calls, emails")
  end

  def start_node(node, opts) do
    defaults = [repo: Repo, name: {:node, node}, node: node]
    start_supervised!({Oban, Keyword.merge(defaults, opts)}, id: node)
  end

  def wait_until(fun, attempts \\ 600) do
    case fun.() do
      result when result in [nil, false] and attempts > 0 ->
        Process.sleep(10)
        wait_until(fun, attempts - 1)

      result ->
        result
    end
  end

  def reload(job), do: Repo.get!(Oban.Job, job.id)
end
