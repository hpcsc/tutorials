defmodule InspectionTest do
  use ExUnit.Case

  import ExUnit.CaptureIO
  import ExUnit.CaptureLog

  describe "find a process" do
    test "a DynamicSupervisor lists each child with the ID :undefined" do
      {:ok, pid} = Depot.Parcel.start("P-children")

      assert {:undefined, pid, :worker, [Depot.Parcel]} in DynamicSupervisor.which_children(
               Depot.ParcelSupervisor
             )
    end

    test "a process from spawn/1 has no $ancestors and no $initial_call" do
      pid = spawn(fn -> receive do: (:stop -> :ok) end)

      assert Process.info(pid, :dictionary) == {:dictionary, []}
      send(pid, :stop)
    end
  end

  describe "read a process" do
    test "Process.info/1 leaves out the memory, so ask for it by name" do
      refute Keyword.has_key?(Process.info(self()), :memory)
      assert {:memory, bytes} = Process.info(self(), :memory)
      assert bytes > 0
    end

    test ":sys.trace/2 writes each event to the group leader of the traced process" do
      {:ok, device} = StringIO.open("")
      {:ok, agent} = Agent.start_link(fn -> 0 end)
      Process.group_leader(agent, device)

      output =
        capture_io(fn ->
          :sys.trace(agent, true)
          Agent.update(agent, &(&1 + 1))
          :sys.trace(agent, false)
        end)

      {_input, traced} = StringIO.contents(device)
      assert output == ""
      assert traced =~ "*DBG*"
    end

    test ":sys.statistics/2 counts the messages of a process" do
      {:ok, agent} = Agent.start_link(fn -> 0 end)
      :ok = :sys.statistics(agent, true)
      for _ <- 1..5, do: Agent.update(agent, &(&1 + 1))

      {:ok, statistics} = :sys.statistics(agent, :get)
      assert statistics[:messages_in] == 5
      assert statistics[:messages_out] == 5
    end
  end

  describe "trace calls" do
    test "a match spec with a map pattern traces only the calls whose argument matches" do
      parent = self()

      {:ok, _tracer} =
        :dbg.tracer(:process, {fn message, count -> send(parent, message) && count end, 0})

      {:ok, _matched} = :dbg.p(self(), [:c])
      {:ok, _matched} = :dbg.tp(Depot.Rates, :price, 1, [{[%{to: "PER"}], [], [{:return_trace}]}])

      Depot.Rates.price(%{to: "PER", grams: 1000})
      Depot.Rates.price(%{to: "MEL", grams: 1000})
      Process.sleep(100)
      :dbg.stop()

      assert_received {:trace, _pid, :call, {Depot.Rates, :price, [%{to: "PER", grams: 1000}]}}
      assert_received {:trace, _pid, :return_from, {Depot.Rates, :price, 1}, 1650}
      refute_received {:trace, _pid, :call, {Depot.Rates, :price, [%{to: "MEL"}]}}
    end
  end

  describe "find the process that uses the most" do
    test "Process.info/1 on 100,000 processes builds a list of more than 50 MB in the caller" do
      pids = for _ <- 1..100_000, do: spawn(fn -> receive do: (:stop -> :ok) end)

      infos = Enum.map(Process.list(), &Process.info/1)
      top = :recon.proc_count(:memory, 5)

      assert length(infos) > 100_000
      assert :erts_debug.flat_size(infos) * 8 > 50_000_000
      assert length(top) == 5
      Enum.each(pids, &send(&1, :stop))
    end
  end

  describe "two versions of a module" do
    test "a third load kills a process that still runs the oldest version" do
      version = fn number ->
        """
        defmodule Depot.Waiter do
          def version, do: #{number}

          def wait do
            receive do
              :stop -> :ok
            end
          end
        end
        """
      end

      capture_io(:stderr, fn -> Code.compile_string(version.(1)) end)
      pid = spawn(Depot.Waiter, :wait, [])
      ref = Process.monitor(pid)

      capture_io(:stderr, fn -> Code.compile_string(version.(2)) end)
      assert :erlang.check_old_code(Depot.Waiter)
      assert :erlang.check_process_code(pid, Depot.Waiter)
      refute :code.soft_purge(Depot.Waiter)

      capture_io(:stderr, fn -> Code.compile_string(version.(3)) end)
      assert_receive {:DOWN, ^ref, :process, ^pid, :killed}
      assert apply(Depot.Waiter, :version, []) == 3
    end
  end

  describe "crash reports" do
    test "a crash report holds the reason, the last message and the state" do
      :sys.replace_state(Depot.Mailer, fn _sent -> 0 end)

      log =
        capture_log(fn ->
          GenServer.cast(Depot.Mailer, :wrong)
          Process.sleep(200)
        end)

      assert log =~ "GenServer Depot.Mailer terminating"

      assert log =~
               "** (FunctionClauseError) no function clause matching in Depot.Mailer.handle_cast/2"

      assert log =~ ~s(Last message: {:"$gen_cast", :wrong})
      assert log =~ "State: 0"
    end

    test "format_status/1 decides what the crash report shows of the state" do
      :sys.replace_state(Depot.Quotes, fn _cache -> %{} end)
      Depot.Quotes.price(%{from: "SYD", to: "ADL", grams: 250, at: ~U[2026-12-12 01:00:00Z]})

      log =
        capture_log(fn ->
          GenServer.cast(Depot.Quotes, :wrong)
          Process.sleep(200)
        end)

      assert log =~ "GenServer Depot.Quotes terminating"
      assert log =~ "State: %{entries: 1}"
    end

    test ":erlang.halt/1 with a string writes a crash dump with that slogan" do
      path =
        Path.join(System.tmp_dir!(), "depot_crash_#{System.unique_integer([:positive])}.dump")

      {_output, status} =
        System.cmd("elixir", ["-e", ~s{:erlang.halt(~c"depot stopped")}],
          env: [{"ERL_CRASH_DUMP", path}],
          stderr_to_stdout: true
        )

      dump = File.read!(path)
      File.rm!(path)
      assert status != 0
      assert String.starts_with?(dump, "=erl_crash_dump:")
      assert dump =~ "Slogan: depot stopped"
    end
  end
end
