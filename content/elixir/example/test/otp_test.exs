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

    test "use GenServer defines child_spec/1" do
      assert Counter.child_spec(0) == %{id: Counter, start: {Counter, :start_link, [0]}}
    end
  end

  describe "Supervisor" do
    test "the application supervisor starts Counter" do
      assert [{Counter, pid, :worker, [Counter]}] = Supervisor.which_children(Greeter.Supervisor)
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

      assert [{Counter, ^new_pid, :worker, [Counter]}] =
               Supervisor.which_children(Greeter.Supervisor)

      assert Counter.get() == 0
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
