defmodule RemoteTest do
  use ExUnit.Case, async: true

  @quiet [rates_path: "test/rates.csv", traffic_every: nil]

  @fixed_quotes """
  defmodule Depot.Quotes do
    use GenServer

    def start_link(_opts), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

    def price(request), do: GenServer.call(__MODULE__, {:price, request})

    @impl true
    def init(cache), do: {:ok, cache}

    @impl true
    def handle_call({:price, request}, _from, cache) do
      key = Map.delete(request, :at)

      case Map.fetch(cache, key) do
        {:ok, cents} ->
          {:reply, cents, cache}

        :error ->
          cents = Depot.Rates.price(request)
          {:reply, cents, Map.put(cache, key, cents)}
      end
    end
  end
  """

  describe "connect to a node" do
    test "epmd knows the name and the port of each node of the host" do
      {peer, _node} = LiveNode.start(:depot_epmd, @quiet)

      {:ok, names} = :erl_epmd.names(~c"127.0.0.1")
      LiveNode.stop(peer)

      assert Enum.any?(names, fn {name, port} -> name == ~c"depot_epmd" and port > 0 end)
    end

    test "a node with another cookie refuses the connection" do
      {:ok, peer, node} =
        :peer.start(%{
          name: :depot_cookie,
          host: ~c"127.0.0.1",
          longnames: true,
          connection: :standard_io,
          args: [~c"-setcookie", ~c"another_cookie"]
        })

      refute Node.connect(node)
      :peer.stop(peer)
    end

    test "the end of the input of an IEx remote shell stops the target node" do
      {_peer, node} = LiveNode.start(:depot_eof, @quiet)

      output = LiveNode.remote_shell(node, "1 + 1\n", :iex, "ops_eof")

      assert output =~ "Read EOF"
      assert LiveNode.stopped?(node)
    end

    test "the end of the input of an Erlang remote shell keeps the target node" do
      {peer, node} = LiveNode.start(:depot_erl, @quiet)

      output = LiveNode.remote_shell(node, "1 + 1.\n", :erl, "ops_erl")
      Process.sleep(500)

      assert output =~ "Read EOF"
      assert Node.ping(node) == :pong
      LiveNode.stop(peer)
    end

    test "System.halt/0 in a remote shell stops the target node, and the shell reports it" do
      {_peer, node} = LiveNode.start(:depot_halt, @quiet)
      cookie = Atom.to_string(Node.get_cookie())

      port =
        Port.open({:spawn_executable, System.find_executable("iex")}, [
          :binary,
          :stderr_to_stdout,
          args: ["--name", "ops_halt@127.0.0.1", "--cookie", cookie, "--remsh", "#{node}"]
        ])

      {:os_pid, os_pid} = Port.info(port, :os_pid)
      on_exit(fn -> System.cmd("kill", ["#{os_pid}"]) end)

      Port.command(port, "System.halt()\n")

      read_until(port, "*** ERROR: Shell process terminated! (^G to start new job) ***")

      assert LiveNode.stopped?(node)
    end

    test "elixir --rpc-eval runs one expression on the node and keeps the node" do
      {peer, node} = LiveNode.start(:depot_rpc, @quiet)

      {output, 0} =
        System.cmd("elixir", [
          "--name",
          "rpc@127.0.0.1",
          "--cookie",
          Atom.to_string(Node.get_cookie()),
          "--rpc-eval",
          Atom.to_string(node),
          "IO.inspect(Process.info(Process.whereis(Depot.Mailer), :message_queue_len))"
        ])

      assert output == "{:message_queue_len, 0}\n"
      assert Node.ping(node) == :pong
      LiveNode.stop(peer)
    end
  end

  describe "the tools of runtime_tools" do
    test ":scheduler does not exist on a node without runtime_tools in the code path" do
      {peer, node} = LiveNode.start(:depot_tools, @quiet)

      true = :erpc.call(node, :code, :del_path, [:runtime_tools])
      %{result: {:error, :error, banner}} = LiveNode.run(node, ":scheduler.utilization(1)")
      LiveNode.stop(peer)

      assert banner =~
               "function :scheduler.utilization/1 is undefined (module :scheduler is not available)"
    end
  end

  describe "change a running node" do
    test "nl/2 loads the local version of a module into another node" do
      {peer, node} = LiveNode.start(:depot_nl, @quiet)

      result = IEx.Helpers.nl([node], Depot.Rates)
      old_code = :erpc.call(node, :erlang, :check_old_code, [Depot.Rates])
      LiveNode.stop(peer)

      assert result == {:ok, [{node, :loaded, Depot.Rates}]}
      assert old_code
    end

    test "a fixed Depot.Quotes stops the growth, and :sys.replace_state/2 drops the old entries" do
      {peer, node} = LiveNode.start(:depot_fix, rates_path: "test/rates.csv", traffic_every: 10)

      entries = fn ->
        LiveNode.run(node, ":sys.get_state(Depot.Quotes) |> map_size()").result |> elem(1)
      end

      Process.sleep(1_000)
      before_fix = entries.()
      LiveNode.run(node, "Code.compile_string(#{inspect(@fixed_quotes)})")
      Process.sleep(1_000)
      after_fix = entries.()
      LiveNode.run(node, ":sys.replace_state(Depot.Quotes, fn _cache -> %{} end)")
      Process.sleep(1_000)
      after_replace = entries.()
      LiveNode.stop(peer)

      assert before_fix > 50
      assert after_fix - before_fix <= 32
      assert after_replace <= 32
    end
  end

  defp read_until(port, text, output \\ "") do
    receive do
      {^port, {:data, data}} ->
        output = output <> data
        if output =~ text, do: output, else: read_until(port, text, output)
    after
      30_000 -> flunk("no #{inspect(text)} in the output:\n#{output}")
    end
  end
end
