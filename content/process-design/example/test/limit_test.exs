defmodule LimitTest do
  use ExUnit.Case, async: true

  alias Exchange.Limit

  describe "check" do
    test "allows max checks in one window" do
      limit = Limit.new(2, 60_000)
      {:ok, limit} = Limit.check(limit, 0)
      {:ok, limit} = Limit.check(limit, 1)

      assert Limit.check(limit, 2) == {:error, :limit_reached}
    end

    test "a new window starts a new count" do
      limit = Limit.new(1, 60_000)
      {:ok, limit} = Limit.check(limit, 59_999)

      assert {:ok, %Limit{count: 1, window: 1}} = Limit.check(limit, 60_000)
    end
  end
end
