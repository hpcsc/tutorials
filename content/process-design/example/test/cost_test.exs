defmodule CostTest do
  use ExUnit.Case, async: false

  alias Exchange.Cost

  describe "cost of one read" do
    test "a call is more than 20 times slower than a function call, and a call that returns a large list is slower again" do
      cost = Map.new(Cost.measure(50_000), &{&1.id, &1.ns})

      assert cost.call > 20 * cost.function
      assert cost.call_list > 10 * cost.call
      assert cost.ets < cost.call
      assert cost.persistent_term < cost.call
      assert cost.atomics < cost.call
    end
  end
end
