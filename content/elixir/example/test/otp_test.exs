defmodule OtpTest do
  use ExUnit.Case

  describe "a server process by hand" do
    test "the loop keeps the count in its argument" do
      pid = ManualCounter.start(0)
      ManualCounter.increment(pid)
      ManualCounter.increment(pid)

      assert ManualCounter.get(pid) == 2
    end
  end

  describe "GenServer" do
    test "cast does not wait and call waits for the reply" do
      before = Counter.get()
      Counter.increment()

      assert Counter.get() == before + 1
    end

    test "init returns the first state, and the other callbacks return the next state" do
      assert Counter.init(0) == {:ok, 0}
      assert Counter.handle_cast(:increment, 1) == {:noreply, 2}
      assert Counter.handle_call(:get, {self(), make_ref()}, 2) == {:reply, 2, 2}
    end

    test "use GenServer defines child_spec/1" do
      assert Counter.child_spec(0) == %{id: Counter, start: {Counter, :start_link, [0]}}
    end
  end

  describe "Supervisor" do
    test "the application supervisor starts Counter" do
      children = Supervisor.which_children(Shop.Supervisor)

      assert {Counter, pid, :worker, [Counter]} = List.keyfind(children, Counter, 0)
      assert pid == Process.whereis(Counter)
    end

    test "the supervisor starts a killed Counter again with the first state" do
      Counter.increment()
      old_pid = Process.whereis(Counter)

      Process.exit(old_pid, :kill)
      new_pid = wait_until(fn -> new_pid(Process.whereis(Counter), old_pid) end)

      assert Counter.get() == 0
      refute new_pid == old_pid
    end

    test "an error stops Counter, and the new process has the name and the first state" do
      import ExUnit.CaptureLog

      for _ <- 1..3, do: Counter.increment()
      old_pid = Process.whereis(Counter)
      ref = Process.monitor(old_pid)

      capture_log(fn ->
        GenServer.cast(Counter, :no_such_message)
        assert_receive {:DOWN, ^ref, :process, ^old_pid, {:function_clause, _stack}}, 1_000
      end)

      new_pid = wait_until(fn -> new_pid(Process.whereis(Counter), old_pid) end)

      children = Supervisor.which_children(Shop.Supervisor)

      assert {Counter, ^new_pid, :worker, [Counter]} = List.keyfind(children, Counter, 0)
      assert Counter.get() == 0
    end

    test "a DynamicSupervisor starts one cart for each visitor, and a new empty cart after a crash" do
      start = fn -> DynamicSupervisor.start_child(Shop.CartSupervisor, {Agent, fn -> [] end}) end
      {:ok, ann} = start.()
      {:ok, bo} = start.()
      for pid <- [ann, bo], do: Agent.update(pid, &Cart.add(&1, {"tea", 450}))

      Process.exit(bo, :kill)

      pids = fn ->
        for {_id, pid, _type, _modules} <- DynamicSupervisor.which_children(Shop.CartSupervisor),
            is_pid(pid),
            do: pid
      end

      new_bo = wait_until(fn -> Enum.find(pids.(), &(&1 not in [ann, bo])) end)

      assert Agent.get(ann, &Cart.total/1) == 450
      assert Agent.get(new_bo, &Cart.total/1) == 0
      for pid <- [ann, new_bo], do: DynamicSupervisor.terminate_child(Shop.CartSupervisor, pid)
    end

    test "a supervisor allows 3 restarts in 5 seconds by default" do
      {:ok, supervisor} = Supervisor.start_link([{Agent, fn -> 0 end}], strategy: :one_for_one)
      Process.unlink(supervisor)
      ref = Process.monitor(supervisor)

      for restart <- 1..4 do
        pid = wait_until(fn -> child_pid(supervisor) end)
        Process.exit(pid, :kill)

        if restart < 4, do: wait_until(fn -> new_pid(child_pid(supervisor), pid) end)
      end

      assert_receive {:DOWN, ^ref, :process, ^supervisor, :shutdown}, 1_000
    end
  end

  defp child_pid(supervisor) do
    case Supervisor.which_children(supervisor) do
      [{_id, pid, _type, _modules}] when is_pid(pid) -> pid
      _restarting -> nil
    end
  end

  defp new_pid(pid, old_pid) when is_pid(pid) and pid != old_pid, do: pid
  defp new_pid(_pid, _old_pid), do: nil

  defp wait_until(fun, attempts \\ 200) do
    case fun.() do
      nil when attempts > 0 ->
        Process.sleep(5)
        wait_until(fun, attempts - 1)

      result ->
        result
    end
  end
end
