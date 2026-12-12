defmodule SharedTest do
  use ExUnit.Case, async: true

  alias Exchange.Shared

  describe "ETS" do
    test "two lookups give two copies, and two reads of a persistent term give one term" do
      table = :ets.new(:copies, [:public])
      :ets.insert(table, {:list, Enum.to_list(1..1_000)})
      [{:list, first}] = :ets.lookup(table, :list)
      [{:list, second}] = :ets.lookup(table, :list)
      :persistent_term.put({__MODULE__, :list}, Enum.to_list(1..1_000))

      refute :erts_debug.same(first, second)

      assert :erts_debug.same(
               :persistent_term.get({__MODULE__, :list}),
               :persistent_term.get({__MODULE__, :list})
             )

      :persistent_term.erase({__MODULE__, :list})
    end

    test "the heir gets the table when the owner stops" do
      parent = self()

      owner =
        spawn(fn ->
          table = :ets.new(:inherited, [:public, {:heir, parent, :rates}])
          send(parent, {:table, table})
          receive do: (:stop -> :ok)
        end)

      table = receive do: ({:table, table} -> table)
      send(owner, :stop)

      assert_receive {:"ETS-TRANSFER", ^table, ^owner, :rates}
      assert :ets.info(table, :owner) == self()
    end
  end

  describe "counter race" do
    test "lookup, then insert loses increments, and update_counter loses none" do
      assert Shared.counter_race(:lookup_insert, 12, 10_000) < 120_000
      assert Shared.counter_race(:update_counter, 12, 10_000) == 120_000
    end
  end

  describe "persistent term" do
    test "an update returns at once, and each process that holds the old term gets a copy" do
      result = Shared.persistent_term_update(200, 1_000)

      assert result.put_us < 1_000
      assert result.heap_before < 1_000
      assert result.heap_after > result.heap_before + 2_000
    end
  end

  describe "Task.async_stream" do
    test "runs as many tasks at the same time as there are schedulers" do
      {:ok, counter} = Agent.start_link(fn -> {0, 0} end)

      1..60
      |> Task.async_stream(fn _item ->
        Agent.update(counter, fn {now, top} -> {now + 1, max(top, now + 1)} end)
        Process.sleep(20)
        Agent.update(counter, fn {now, top} -> {now - 1, top} end)
      end)
      |> Stream.run()

      assert Agent.get(counter, fn {_now, top} -> top end) == System.schedulers_online()
    end

    test "a task that runs longer than 5,000 ms exits the caller" do
      reason =
        catch_exit(
          [5_100]
          |> Task.async_stream(&Process.sleep/1)
          |> Stream.run()
        )

      assert reason == {:timeout, {Task.Supervised, :stream, [5_000]}}
    end
  end
end
