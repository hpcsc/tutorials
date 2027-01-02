defmodule TreeTest do
  use ExUnit.Case, async: false

  alias Exchange.{Limit, LimitTable, RateTable}

  @moduletag :capture_log

  defp restart(name) do
    old = Process.whereis(name)
    ref = Process.monitor(old)
    Process.exit(old, :kill)
    assert_receive {:DOWN, ^ref, :process, ^old, :killed}
    Wait.until(fn -> Process.whereis(name) not in [nil, old] end)
  end

  defp fetch_or_no_table(pair) do
    RateTable.fetch(pair)
  rescue
    ArgumentError -> :no_table
  end

  describe "children" do
    test "the supervisor starts the children in this order" do
      ids =
        Exchange.Supervisor
        |> Supervisor.which_children()
        |> Enum.reverse()
        |> Enum.map(&elem(&1, 0))

      assert ids == [
               Exchange.TaskSupervisor,
               RateTable,
               LimitTable,
               Exchange.LimitServer,
               Exchange.LimitPartitions,
               Exchange.Users,
               Exchange.AuditLog
             ]
    end

    test "Users starts the Registry before the DynamicSupervisor, with rest_for_one" do
      ids =
        Exchange.Users |> Supervisor.which_children() |> Enum.reverse() |> Enum.map(&elem(&1, 0))

      assert ids == [Exchange.UserRegistry, Exchange.UserSupervisor]
      assert :sys.get_state(Exchange.Users) |> elem(2) == :rest_for_one
    end
  end

  describe "state after a crash" do
    test "the table of rates goes away with RateTable, and the new RateTable fills it in init/1" do
      table = :ets.whereis(RateTable)
      restart(RateTable)

      assert fetch_or_no_table({"EUR", "USD"}) in [:no_table, {:error, :unknown_pair}]
      assert Wait.until(fn -> RateTable.fetch({"EUR", "USD"}) == {:ok, 10_850} end)
      refute :ets.whereis(RateTable) == table
    end

    test "a lookup in a table that does not exist raises ArgumentError" do
      assert_raise ArgumentError, fn -> :ets.lookup(:no_such_table, {"EUR", "USD"}) end
    end

    test "the counters go away with LimitTable, so a user gets a new window" do
      user = "pro-tree-#{System.unique_integer([:positive])}"
      for _check <- 1..3, do: LimitTable.check(user)
      window = div(System.system_time(:millisecond), 60_000)
      restart(LimitTable)

      assert :ets.lookup(LimitTable, {user, window}) == []
    end
  end

  describe "LimitTable" do
    test "update_counter counts each check of many processes" do
      user = "pro-shared-#{System.unique_integer([:positive])}"

      results =
        1..12
        |> Task.async_stream(fn _process -> for _check <- 1..100, do: LimitTable.check(user) end)
        |> Enum.flat_map(fn {:ok, list} -> list end)

      assert Enum.count(results, &(&1 == :ok)) == 1_000
      assert Enum.count(results, &(&1 == {:error, :limit_reached})) == 200
    end

    test "gives the same answers as the rule in Exchange.Limit" do
      user = "tree-rule-#{System.unique_integer([:positive])}"

      {answers, _limit} =
        Enum.map_reduce(1..102, Limit.new(100, 60_000), fn _check, limit ->
          case Limit.check(limit, 0) do
            {:ok, limit} -> {:ok, limit}
            {:error, reason} -> {{:error, reason}, limit}
          end
        end)

      assert for(_check <- 1..102, do: LimitTable.check(user)) == answers
    end

    test "delete_windows_before deletes old counters and keeps the plans" do
      user = "tree-old-#{System.unique_integer([:positive])}"
      :ets.insert(LimitTable, {{user, 1}, 5})
      :ets.insert(LimitTable, {{:plan, user}, 100})
      LimitTable.delete_windows_before(2)

      assert :ets.lookup(LimitTable, {user, 1}) == []
      assert :ets.lookup(LimitTable, {:plan, user}) == [{{:plan, user}, 100}]
    end
  end
end
