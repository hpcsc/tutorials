defmodule RuntimeTest do
  use ExUnit.Case

  describe "the compiler" do
    test "quote returns a call as a tuple of name, metadata and arguments" do
      assert quote(do: sum(1, 2)) == {:sum, [], [1, 2]}
    end

    test "quote returns a variable with an atom in place of the arguments" do
      assert quote(do: delivery) == {:delivery, [], __MODULE__}
    end

    test "on x86-64 and ARM64, the runtime runs the JIT compiler" do
      architecture = to_string(:erlang.system_info(:system_architecture))
      expected = if architecture =~ ~r/^(x86_64|aarch64)-/, do: :jit, else: :emu

      assert :erlang.system_info(:emu_flavor) == expected
    end
  end

  describe "processes" do
    test "on OTP 29, a new process uses 328 words, with a heap of 233 words" do
      pid = spawn(fn -> receive do: (_ -> :ok) end)
      words = :erlang.system_info(:wordsize)

      assert {:memory, bytes} = Process.info(pid, :memory)
      assert div(bytes, words) == 328
      assert Process.info(pid, :heap_size) == {:heap_size, 233}
    end

    test "on OTP 29, the default limit is 1,048,576 processes" do
      assert :erlang.system_info(:process_limit) == 1_048_576
    end

    test "a node with the default flags starts one scheduler for each logical processor" do
      [schedulers, processors, online, available, dirty_io] =
        default_node_info([
          :schedulers,
          :logical_processors,
          :schedulers_online,
          :logical_processors_available,
          :dirty_io_schedulers
        ])

      assert schedulers == known_or_one(processors)
      assert online <= known_or_one(available)
      assert dirty_io == 10
    end

    test "this node runs as many schedulers as System.schedulers_online/0 reports" do
      assert :erlang.system_info(:schedulers_online) == System.schedulers_online()
      assert :erlang.system_info(:dirty_cpu_schedulers) == :erlang.system_info(:schedulers)
    end
  end

  describe "preemption" do
    test "a sleep of 100 ms ends while busy loops run on every scheduler" do
      spinners = for _ <- 1..(System.schedulers_online() * 2), do: spawn(&Spin.forever/0)

      {microseconds, :ok} = :timer.tc(fn -> Process.sleep(100) end)

      assert Enum.all?(spinners, &Process.alive?/1)
      assert div(microseconds, 1000) >= 100
      Enum.each(spinners, &Process.exit(&1, :kill))
    end

    test "a new process runs and replies while busy loops run on every scheduler" do
      spinners = for _ <- 1..(System.schedulers_online() * 2), do: spawn(&Spin.forever/0)
      parent = self()

      spawn(fn -> send(parent, {:ran, Enum.sum(1..1_000)}) end)

      assert_receive {:ran, 500_500}, 5_000
      assert Enum.all?(spinners, &Process.alive?/1)
      Enum.each(spinners, &Process.exit(&1, :kill))
    end
  end

  describe "garbage collection" do
    test "on OTP 29, a short job that fits in the first heap ends with no collection" do
      parent = self()

      spawn(fn ->
        _sum = Enum.sum(Enum.to_list(1..50))
        {:garbage_collection, info} = Process.info(self(), :garbage_collection)
        send(parent, info[:minor_gcs])
      end)

      assert_receive 0, 1_000
    end

    test "a process that builds a large list collects its own heap" do
      parent = self()

      spawn(fn ->
        _list = Enum.to_list(1..10_000)
        {:garbage_collection, info} = Process.info(self(), :garbage_collection)
        send(parent, info[:minor_gcs])
      end)

      assert_receive collections when collections > 0, 1_000
    end
  end

  describe "the size of a value in words, on OTP 29 with 64-bit words" do
    test "immediate values use no heap words" do
      assert :erts_debug.size(:increment) == 0
      assert :erts_debug.size(2 ** 59 - 1) == 0
    end

    test "boxed values use the heap" do
      assert :erts_debug.size(2 ** 59) == 2
      assert :erts_debug.size(3.14) == 2
      assert :erts_debug.size({1, 2, 3}) == 4
      assert :erts_debug.size([1, 2, 3]) == 6
      assert :erts_debug.size(Enum.to_list(1..100)) == 200
      assert :erts_debug.size(%{id: 7, name: "Ann", roles: [:admin, :dev]}) == 17
      assert :erts_debug.size(Map.new(1..33, &{&1, &1})) == 123
      assert :erts_debug.size(:binary.copy("hello")) == 3
    end

    test "a binary of 64 bytes is on the heap, and a longer binary is a reference" do
      assert :erts_debug.size(String.duplicate("a", 64)) == 10
      assert :erts_debug.size(String.duplicate("a", 65)) == 8
      assert :erts_debug.size(String.duplicate("a", 1000)) == 8
    end
  end

  describe "messages" do
    test "a message to another process is a copy that loses shared parts" do
      list = Enum.to_list(1..String.to_integer("100"))
      pair = {list, list}
      parent = self()

      pid =
        spawn(fn ->
          receive do
            message -> send(parent, {:size, :erts_debug.size(message)})
          end
        end)

      send(pid, pair)

      assert :erts_debug.size(pair) == 203
      assert :erts_debug.flat_size(pair) == 403
      assert_receive {:size, 403}, 1_000
    end

    test "a binary of more than 64 bytes is shared, not copied" do
      big = String.duplicate("a", String.to_integer("1000"))
      parent = self()

      pid =
        spawn(fn ->
          receive do
            _binary ->
              send(parent, Process.info(self(), :binary))
              receive do: (:stop -> :ok)
          end
        end)

      send(pid, big)

      assert_receive {:binary, [{id, 1000, 2}]}, 1_000
      assert {:binary, sender_binaries} = Process.info(self(), :binary)
      assert {id, 1000, 2} in sender_binaries
      assert byte_size(big) == 1000
      send(pid, :stop)
    end
  end

  describe "atoms" do
    test "on OTP 29, the atom table holds 1,048,576 atoms by default" do
      assert :erlang.system_info(:atom_limit) == 1_048_576
    end

    test "String.to_existing_atom/1 refuses a new name" do
      assert_raise ArgumentError, fn -> String.to_existing_atom("no_atom_has_this_name_7f3a") end
    end

    test "String.to_atom/1 adds a new name to the table" do
      before = :erlang.system_info(:atom_count)
      _atom = String.to_atom("a_new_atom_#{System.unique_integer([:positive])}")

      assert :erlang.system_info(:atom_count) == before + 1
    end
  end

  defp default_node_info(keys) do
    expression =
      "io:format(\"~w.\", [[erlang:system_info(K) || K <- [#{Enum.join(keys, ",")}]]]), halt()."

    erl = Path.join(:code.root_dir(), "bin/erl")
    env = [{"ERL_FLAGS", nil}, {"ERL_AFLAGS", nil}, {"ERL_ZFLAGS", nil}]

    {output, 0} = System.cmd(erl, ["-noshell", "-eval", expression], env: env)
    {:ok, tokens, _end} = :erl_scan.string(String.to_charlist(output))
    {:ok, values} = :erl_parse.parse_term(tokens)
    values
  end

  defp known_or_one(:unknown), do: 1
  defp known_or_one(count), do: count
end
