defmodule ManualCounter do
  def start(initial), do: spawn(fn -> loop(initial) end)

  def increment(pid), do: send(pid, :increment)

  def get(pid) do
    send(pid, {:get, self()})

    receive do
      {:count, value} -> value
    end
  end

  defp loop(count) do
    receive do
      :increment ->
        loop(count + 1)

      {:get, caller} ->
        send(caller, {:count, count})
        loop(count)
    end
  end
end
