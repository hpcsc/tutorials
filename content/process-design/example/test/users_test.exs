defmodule IdleServer do
  use GenServer

  def start_link(parent), do: GenServer.start_link(__MODULE__, parent)

  @impl true
  def init(parent), do: {:ok, parent, 50}

  @impl true
  def handle_info(:timeout, parent) do
    send(parent, :idle)
    {:noreply, parent}
  end
end

defmodule UsersTest do
  use ExUnit.Case, async: false

  alias Exchange.UserLimit

  @moduletag :capture_log

  setup do
    for {_id, pid, _type, _modules} <- DynamicSupervisor.which_children(Exchange.UserSupervisor) do
      DynamicSupervisor.terminate_child(Exchange.UserSupervisor, pid)
    end

    :ok
  end

  defp user, do: "users-test-#{System.unique_integer([:positive])}"

  defp pid_of(user) do
    case Registry.lookup(Exchange.UserRegistry, user) do
      [{pid, nil}] -> pid
      [] -> nil
    end
  end

  defp registry_partition do
    [{_id, pid, _type, _modules}] = Supervisor.which_children(Exchange.UserRegistry)
    pid
  end

  describe "start" do
    test "the first check starts a process, and a second start returns the pid of the first" do
      user = user()
      assert UserLimit.check(user) == :ok
      pid = pid_of(user)

      assert DynamicSupervisor.start_child(Exchange.UserSupervisor, {UserLimit, user}) ==
               {:error, {:already_started, pid}}
    end

    test "a process for one user uses less than 3,000 bytes after one check" do
      user = user()
      UserLimit.check(user)
      {:memory, bytes} = Process.info(pid_of(user), :memory)

      assert bytes < 3_000
    end

    test "Registry.lookup/2 works while the process of the Registry is suspended" do
      user = user()
      UserLimit.check(user)
      partition = registry_partition()
      :sys.suspend(partition)

      try do
        assert is_pid(pid_of(user))
      after
        :sys.resume(partition)
      end
    end
  end

  describe "stop" do
    test "a GenServer with a timeout gets :timeout when no message comes" do
      start_supervised!({IdleServer, self()})

      assert_receive :idle, 500
    end

    test "after :timeout the process stops normally, and the supervisor does not start it again" do
      user = user()
      UserLimit.check(user)
      pid = pid_of(user)
      ref = Process.monitor(pid)
      send(pid, :timeout)

      assert_receive {:DOWN, ^ref, :process, ^pid, :normal}
      assert Wait.until(fn -> pid_of(user) == nil end)
    end

    test "a call to a process that stopped exits with noproc" do
      user = user()
      UserLimit.check(user)
      pid = pid_of(user)
      ref = Process.monitor(pid)
      send(pid, :timeout)
      assert_receive {:DOWN, ^ref, :process, ^pid, :normal}

      assert {:noproc, _call} = catch_exit(GenServer.call(pid, :check))
    end

    test "a call that waits in the mailbox when the process stops exits with normal" do
      user = user()
      UserLimit.check(user)
      pid = pid_of(user)
      :sys.suspend(pid)
      send(pid, :timeout)
      call = Task.async(fn -> catch_exit(GenServer.call(pid, :check)) end)
      Wait.until(fn -> Process.info(pid, :message_queue_len) == {:message_queue_len, 2} end)
      :sys.resume(pid)

      assert {:normal, _call} = Task.await(call)
    end
  end

  describe "registry crash" do
    test "a registered process stops with the Registry process, and its supervisor starts it again" do
      user = user()
      UserLimit.check(user)
      pid = pid_of(user)
      ref = Process.monitor(pid)
      Process.exit(registry_partition(), :kill)

      assert_receive {:DOWN, ^ref, :process, ^pid, :killed}
      assert Wait.until(fn -> pid_of(user) not in [nil, pid] end)
    end

    test "ten processes that stop at the same time go past the restart limit of the DynamicSupervisor" do
      users = for _index <- 1..10, do: user()
      Enum.each(users, &UserLimit.check/1)
      supervisor = Process.whereis(Exchange.UserSupervisor)
      ref = Process.monitor(supervisor)
      Process.exit(registry_partition(), :kill)

      assert_receive {:DOWN, ^ref, :process, ^supervisor, :shutdown}, 1_000

      new =
        Wait.until(fn ->
          Process.whereis(Exchange.UserSupervisor) not in [nil, supervisor] &&
            Process.whereis(Exchange.UserSupervisor)
        end)

      assert DynamicSupervisor.count_children(new).active == 0
      assert UserLimit.check(hd(users)) == :ok
    end
  end
end
