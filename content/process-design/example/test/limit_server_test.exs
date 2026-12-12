defmodule LimitServerTest do
  use ExUnit.Case, async: true

  alias Exchange.LimitServer

  describe "check" do
    test "each test gets its own server, with no name" do
      server = start_supervised!(LimitServer)

      assert LimitServer.check(server, "ann") == :ok
      assert :sys.get_state(server) |> Map.keys() == ["ann"]
    end

    test "the 101st check of a user in one window reaches the limit" do
      server = start_supervised!(LimitServer)
      results = for _check <- 1..101, do: LimitServer.check(server, "ann")

      assert Enum.count(results, &(&1 == :ok)) == 100
      assert List.last(results) == {:error, :limit_reached}
    end
  end
end
