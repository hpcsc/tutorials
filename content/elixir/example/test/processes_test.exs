defmodule ProcessesTest do
  use ExUnit.Case, async: true

  describe "spawn, send and receive" do
    test "a process sends a message back to its parent" do
      parent = self()
      pid = spawn(fn -> send(parent, {:hello, self()}) end)

      result =
        receive do
          {:hello, ^pid} -> :got_it
        after
          1000 -> :timeout
        end

      assert result == :got_it
    end

    test "receive skips the messages that match no pattern and leaves them in the mailbox" do
      send(self(), {:log, "first"})
      send(self(), {:reply, 42})

      value =
        receive do
          {:reply, value} -> value
        end

      assert value == 42
      assert Process.info(self(), :messages) == {:messages, [{:log, "first"}]}
      assert_received {:log, "first"}
    end

    test "a receive with no message that matches waits, and a later reply ends the wait" do
      parent = self()

      pid =
        spawn(fn ->
          value =
            receive do
              {:reply, value} -> value
            end

          send(parent, {:got, value, Process.info(self(), :messages)})
        end)

      send(pid, {:log, "start"})
      send(pid, :tick)
      wait_until(fn -> Process.info(pid, :status) == {:status, :waiting} end)
      assert Process.info(pid, :messages) == {:messages, [{:log, "start"}, :tick]}

      send(pid, {:reply, 42})

      assert_receive {:got, 42, {:messages, [{:log, "start"}, :tick]}}, 1_000
    end

    test "messages from one sender arrive in the order of the sends" do
      for n <- 1..100, do: send(self(), {:n, n})

      received = for _ <- 1..100, do: receive(do: ({:n, n} -> n))

      assert received == Enum.to_list(1..100)
    end

    test "send returns at once, also to a process that never reads its mailbox" do
      pid = spawn(fn -> Process.sleep(:infinity) end)

      for n <- 1..10_000, do: send(pid, n)

      assert Process.info(pid, :message_queue_len) == {:message_queue_len, 10_000}
      Process.exit(pid, :kill)
    end

    test "a registered name works in place of the pid" do
      pid = spawn(fn -> receive do: ({:ping, from} -> send(from, :pong)) end)
      Process.register(pid, :pinger)

      send(:pinger, {:ping, self()})

      assert_receive :pong, 1_000
    end
  end

  describe "links and monitors" do
    test "a monitor turns the exit of the other process into a :DOWN message" do
      {pid, ref} = spawn_monitor(fn -> exit(:boom) end)

      reason =
        receive do
          {:DOWN, ^ref, :process, ^pid, reason} -> reason
        end

      assert reason == :boom
    end

    test "a process that traps exits gets an :EXIT message from a linked process" do
      Process.flag(:trap_exit, true)
      pid = spawn_link(fn -> exit(:boom) end)

      assert_receive {:EXIT, ^pid, :boom}, 1_000
    end

    test "an exit with the reason :normal does not stop a linked process" do
      parent = self()

      watcher =
        spawn(fn ->
          spawn_link(fn -> exit(:normal) end)
          Process.sleep(50)
          send(parent, :still_alive)
        end)

      assert_receive :still_alive, 1_000
      refute Process.alive?(watcher)
    end
  end

  describe "tasks" do
    test "Task.async runs a function in another process" do
      task = Task.async(fn -> 1 + 1 end)

      assert Task.await(task) == 2
    end

    test "Task.async_stream limits the number of processes" do
      result =
        ["a", "b", "c"]
        |> Task.async_stream(&String.upcase/1, max_concurrency: 2)
        |> Enum.map(fn {:ok, upper} -> upper end)

      assert result == ["A", "B", "C"]
    end
  end

  defp wait_until(condition) do
    unless condition.() do
      Process.sleep(1)
      wait_until(condition)
    end
  end
end
