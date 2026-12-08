defmodule TraceTest do
  use ExUnit.Case, async: true

  test "two Enum.map/2 calls run all calls of the first function before the second" do
    assert [1, 2] |> Enum.map(&Trace.double/1) |> Enum.map(&Trace.add_one/1) == [3, 5]
    assert Trace.calls() == ["double(1)", "double(2)", "add_one(2)", "add_one(4)"]
  end

  test "two Stream.map/2 calls run both functions on one element before the next element" do
    assert [1, 2] |> Stream.map(&Trace.double/1) |> Stream.map(&Trace.add_one/1) |> Enum.to_list() ==
             [3, 5]

    assert Trace.calls() == ["double(1)", "add_one(2)", "double(2)", "add_one(4)"]
  end

  test "calls returns an empty list when nothing ran" do
    assert Trace.calls() == []
  end
end
