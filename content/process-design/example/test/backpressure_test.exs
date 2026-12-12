defmodule BackpressureTest do
  use ExUnit.Case, async: false

  alias Exchange.Load

  describe "add" do
    test "a cast returns at once, and the entries wait in the queue of the log" do
      result = Load.write_entries(:cast, 200, 1)
      largest = result.samples |> Enum.map(fn {_time, [length]} -> length end) |> Enum.max()

      assert result.sent < 50_000
      assert largest > 150
    end
  end

  describe "add_and_wait" do
    test "a call keeps at most one message in the queue for each sender" do
      one = Load.write_entries(:call, 200, 1)
      ten = Load.write_entries(:call, 200, 10)

      largest = fn result ->
        result.samples |> Enum.map(fn {_time, [length]} -> length end) |> Enum.max()
      end

      assert largest.(one) <= 1
      assert largest.(ten) <= 10
    end
  end
end
