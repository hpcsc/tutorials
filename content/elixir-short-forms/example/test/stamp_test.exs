defmodule StampTest do
  use ExUnit.Case, async: true

  test "a module attribute keeps the value from the compile" do
    started_at = DateTime.utc_now()

    assert Stamp.compiled_at() == Stamp.compiled_at()
    assert DateTime.compare(Stamp.compiled_at(), started_at) == :lt
  end

  test "a default argument runs at each call" do
    first = Stamp.now()
    Process.sleep(2)
    second = Stamp.now()

    assert DateTime.compare(first, second) == :lt
  end
end
