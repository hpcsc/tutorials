defmodule Pricing do
  use GenServer

  def start_link(_opts), do: GenServer.start_link(__MODULE__, :ok, name: __MODULE__)

  @impl true
  def init(:ok), do: {:ok, nil}

  @impl true
  def handle_call(:price, _from, state),
    do: {:reply, GenServer.call(Fees, :fee, 200) + 100, state}

  def handle_call(:base, _from, state), do: {:reply, 100, state}
end

defmodule Fees do
  use GenServer

  def start_link(_opts), do: GenServer.start_link(__MODULE__, :ok, name: __MODULE__)

  @impl true
  def init(:ok), do: {:ok, nil}

  @impl true
  def handle_call(:fee, _from, state),
    do: {:reply, GenServer.call(Pricing, :base, 200) - 95, state}
end

defmodule SelfCaller do
  use GenServer

  def start_link(_opts), do: GenServer.start_link(__MODULE__, :ok)

  @impl true
  def init(:ok), do: {:ok, nil}

  @impl true
  def handle_call(:again, _from, state), do: {:reply, GenServer.call(self(), :again), state}
end

defmodule SlowWorkTest do
  use ExUnit.Case, async: false

  alias Exchange.{BlockingRateServer, RateServer, RateSource}

  @moduletag :capture_log

  setup do
    previous = Application.get_env(:exchange, :source_ms)
    Application.put_env(:exchange, :source_ms, 100)

    on_exit(fn ->
      if previous,
        do: Application.put_env(:exchange, :source_ms, previous),
        else: Application.delete_env(:exchange, :source_ms)
    end)
  end

  defp wait_for_cached_pair_during_miss(module) do
    server = start_supervised!(module)
    {:ok, 10_850} = module.fetch(server, {"EUR", "USD"})
    miss = Task.async(fn -> module.fetch(server, {"GBP", "USD"}) end)
    Process.sleep(5)

    {milliseconds, {:ok, 10_850}} =
      Wait.milliseconds(fn -> module.fetch(server, {"EUR", "USD"}) end)

    assert Task.await(miss) == {:ok, 12_710}
    milliseconds
  end

  describe "a fetch inside handle_call/3" do
    test "a call for a pair in the cache waits for the fetch of another pair" do
      assert wait_for_cached_pair_during_miss(BlockingRateServer) > 80
    end
  end

  describe "a reply from a task" do
    test "a call for a pair in the cache returns at once during the fetch of another pair" do
      assert wait_for_cached_pair_during_miss(RateServer) < 10
    end

    test "the server keeps the rate that the task fetched" do
      server = start_supervised!(RateServer)
      {:ok, 12_710} = RateServer.fetch(server, {"GBP", "USD"})

      assert :sys.get_state(server) == %{{"GBP", "USD"} => 12_710}
    end

    test "an unknown pair gives an error" do
      server = start_supervised!(RateServer)

      assert RateServer.fetch(server, {"EUR", "XXX"}) == {:error, :unknown_pair}
    end
  end

  describe "fetch_all" do
    test "fetches at most four pairs at the same time" do
      count = length(RateSource.pairs())
      {milliseconds, rates} = Wait.milliseconds(&RateSource.fetch_all/0)

      assert count == 6
      assert length(rates) == 6
      assert milliseconds >= 200
      assert milliseconds < 300
    end
  end

  describe "calls between servers" do
    test "a server that calls itself exits at once with calling_self" do
      server = start_supervised!(SelfCaller)
      Process.unlink(server)

      {milliseconds, reason} =
        Wait.milliseconds(fn -> catch_exit(GenServer.call(server, :again)) end)

      assert {{:calling_self, _call}, _outer} = reason
      assert milliseconds < 100
    end

    test "two servers that call each other wait until the timeout and both crash" do
      start_supervised!(Supervisor.child_spec(Pricing, restart: :temporary))
      start_supervised!(Supervisor.child_spec(Fees, restart: :temporary))

      {milliseconds, reason} =
        Wait.milliseconds(fn -> catch_exit(GenServer.call(Pricing, :price)) end)

      assert milliseconds >= 200
      assert milliseconds < 1_000
      assert inspect(reason) =~ ":timeout"

      assert Wait.until(fn ->
               Process.whereis(Pricing) == nil and Process.whereis(Fees) == nil
             end)
    end
  end
end
