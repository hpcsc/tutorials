defmodule Studio.Test.Sleep do
  use Oban.Worker, queue: :payments

  @impl Oban.Worker
  def perform(%Oban.Job{id: id, attempt: attempt, args: %{"ms" => ms}}) do
    Studio.Test.Runs.start(id, attempt)
    Process.sleep(ms)
    Studio.Test.Runs.stop(id, attempt)
    :ok
  end
end

defmodule Studio.Test.Runs do
  use Agent

  def start_link(_opts),
    do: Agent.start_link(fn -> %{now: MapSet.new(), max: 0, all: []} end, name: __MODULE__)

  def start(id, attempt) do
    Agent.update(__MODULE__, fn state ->
      now = MapSet.put(state.now, {id, attempt})

      %{
        state
        | now: now,
          max: max(state.max, MapSet.size(now)),
          all: state.all ++ [{id, attempt}]
      }
    end)
  end

  def stop(id, attempt) do
    Agent.update(__MODULE__, fn state ->
      %{state | now: MapSet.delete(state.now, {id, attempt})}
    end)
  end

  def max_at_once, do: Agent.get(__MODULE__, & &1.max)

  def all, do: Agent.get(__MODULE__, & &1.all)
end

defmodule Studio.Test.Probe do
  use Oban.Worker, queue: :payments, max_attempts: 3

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"return" => return}}) do
    case return do
      "ok" -> :ok
      "ok_value" -> {:ok, 42}
      "error" -> {:error, :gateway_timeout}
      "raise" -> raise ArgumentError, "bad card"
      "exit" -> exit(:boom)
      "throw" -> throw(:oops)
      "timeout" -> Process.sleep(1_000)
      "cancel" -> {:cancel, :card_declined}
      "snooze" -> {:snooze, 30}
      "atom_error" -> :error
      "nil" -> nil
    end
  end

  @impl Oban.Worker
  def timeout(%Oban.Job{args: %{"return" => "timeout"}}), do: 100
  def timeout(_job), do: :infinity
end
