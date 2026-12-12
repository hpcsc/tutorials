defmodule Exchange.Shared do
  def counter_race(mode, processes, increments) when mode in [:lookup_insert, :update_counter] do
    table = :ets.new(:counts, [:public, write_concurrency: true])
    :ets.insert(table, {"ann", 0})

    1..processes
    |> Enum.map(fn _process ->
      Task.async(fn -> for _step <- 1..increments, do: increment(mode, table, "ann") end)
    end)
    |> Task.await_many(60_000)

    [{"ann", count}] = :ets.lookup(table, "ann")
    :ets.delete(table)
    count
  end

  def increment(:lookup_insert, table, user) do
    [{^user, count}] = :ets.lookup(table, user)
    :ets.insert(table, {user, count + 1})
  end

  def increment(:update_counter, table, user), do: :ets.update_counter(table, user, 1)

  def persistent_term_update(holders, length) do
    key = {__MODULE__, :rates}
    :persistent_term.put(key, Enum.to_list(1..length))
    parent = self()

    pids =
      for _holder <- 1..holders do
        spawn(fn ->
          rates = :persistent_term.get(key)
          send(parent, {:holding, self()})
          receive do: (:stop -> length(rates))
        end)
      end

    for pid <- pids, do: receive(do: ({:holding, ^pid} -> :ok))
    first = hd(pids)
    {:total_heap_size, before} = Process.info(first, :total_heap_size)
    memory_before = :erlang.memory(:processes)
    {microseconds, :ok} = :timer.tc(fn -> :persistent_term.put(key, :replaced) end)
    after_words = wait_for_heap_above(first, before, 200)
    Process.sleep(300)
    memory_after = :erlang.memory(:processes)

    Enum.each(pids, &send(&1, :stop))
    :persistent_term.erase(key)

    %{
      put_us: microseconds,
      heap_before: before,
      heap_after: after_words,
      memory_kb: div(memory_after - memory_before, 1024)
    }
  end

  defp wait_for_heap_above(pid, words, attempts) do
    {:total_heap_size, now} = Process.info(pid, :total_heap_size)

    if now > words or attempts == 0 do
      now
    else
      Process.sleep(5)
      wait_for_heap_above(pid, words, attempts - 1)
    end
  end
end
