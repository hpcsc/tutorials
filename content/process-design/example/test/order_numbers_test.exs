defmodule SlowOrderNumbers do
  use GenServer

  def start_link(first), do: GenServer.start_link(__MODULE__, first)

  @impl true
  def init(first), do: {:ok, first}

  @impl true
  def handle_call(:next, _from, number) do
    Process.sleep(20)
    {:reply, number, number + 1}
  end
end

defmodule OrderNumbersTest do
  use ExUnit.Case, async: true

  describe "next" do
    test "gives each number to one caller only" do
      server = start_supervised!({OrderNumbers, 1})

      numbers =
        1..100
        |> Task.async_stream(fn _caller -> OrderNumbers.next(server) end, max_concurrency: 100)
        |> Enum.map(fn {:ok, number} -> number end)

      assert Enum.sort(numbers) == Enum.to_list(1..100)
    end

    test "with 20 ms of work for each message, the third caller waits for three messages" do
      server = start_supervised!({SlowOrderNumbers, 1})
      call = fn -> GenServer.call(server, :next) end

      waits =
        1..3
        |> Enum.map(fn _caller -> Task.async(fn -> Wait.milliseconds(call) end) end)
        |> Task.await_many()

      for {milliseconds, number} <- waits, do: assert(milliseconds >= number * 20)
    end
  end

  describe "start_link" do
    @tag :capture_log
    test "a crash of the server stops the process that started it" do
      # The first use of a module loads it, and on a busy computer this can take longer than assert_receive waits.
      Code.ensure_loaded!(OrderNumbers)
      parent = self()

      {caller, ref} =
        spawn_monitor(fn ->
          {:ok, server} = OrderNumbers.start_link(1)
          send(parent, {:server, server})
          receive do: (:never -> :ok)
        end)

      assert_receive {:server, server}
      Process.exit(server, :kill)

      assert_receive {:DOWN, ^ref, :process, ^caller, :killed}
    end
  end

  describe "a new process" do
    test "on OTP 29, uses 2,624 bytes" do
      pid = spawn(fn -> receive do: (_message -> :ok) end)

      assert Process.info(pid, :memory) == {:memory, 2_624}
    end
  end
end
