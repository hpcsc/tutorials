defmodule FirstLookTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureLog

  describe "a function" do
    test "returns a new list and leaves the old one" do
      cart = ["tea"]

      assert Cart.add(cart, "milk") == ["milk", "tea"]
      assert cart == ["tea"]
    end
  end

  describe "a process" do
    test "an error stops only the process that raises it" do
      log =
        capture_log(fn ->
          {pid, ref} = spawn_monitor(fn -> raise "no connection" end)
          assert_receive {:DOWN, ^ref, :process, ^pid, {%RuntimeError{}, _stack}}, 1_000
          # The logger writes the line after the exit. On a busy computer, this took up to 100 ms.
          Process.sleep(500)
        end)

      assert log =~ "raised an exception\n** (RuntimeError) no connection"
      assert Cart.add(["tea"], "milk") == ["milk", "tea"]
    end
  end

  describe "the walk from start to end" do
    test "an item with no price stops the total" do
      assert_raise FunctionClauseError, fn -> Cart.total(["coffee"]) end
    end

    test "two agents keep separate carts" do
      {:ok, ann} = Agent.start_link(fn -> [] end)
      {:ok, bo} = Agent.start_link(fn -> [] end)
      Agent.update(ann, fn items -> Cart.add(items, {"tea", 450}) end)

      assert Agent.get(ann, fn items -> Cart.total(items) end) == 450
      assert Agent.get(bo, fn items -> Cart.total(items) end) == 0
    end
  end

  describe "one process for each visitor" do
    setup do
      children =
        for name <- [:ann, :bo, :cy] do
          Supervisor.child_spec({Agent, fn -> ["tea"] end}, id: name)
        end

      {:ok, supervisor} = Supervisor.start_link(children, strategy: :one_for_one)
      %{supervisor: supervisor}
    end

    test "a failed process loses its cart, and the others continue", %{supervisor: supervisor} do
      before = pids(supervisor)
      for {_name, pid} <- before, do: Agent.update(pid, &Cart.add(&1, "milk"))
      ref = Process.monitor(before.bo)

      capture_log(fn ->
        Agent.cast(before.bo, fn _cart -> raise "bad price" end)
        assert_receive {:DOWN, ^ref, :process, _pid, _reason}, 1_000
      end)

      later = pids(supervisor)

      assert {later.ann, later.cy} == {before.ann, before.cy}
      refute later.bo == before.bo
      assert Agent.get(later.ann, & &1) == ["milk", "tea"]
      assert Agent.get(later.bo, & &1) == ["tea"]
    end
  end

  defp pids(supervisor) do
    for {name, pid, _type, _modules} <- Supervisor.which_children(supervisor), into: %{} do
      {name, pid}
    end
  end
end
