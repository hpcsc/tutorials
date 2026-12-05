defmodule Toolkit.DebugTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  require Toolkit.Debug

  test "show prints the code and its value, and returns the value" do
    x = 2

    output = capture_io(fn -> assert Toolkit.Debug.show(x * 21) == 42 end)

    assert output == "x * 21 = 42\n"
  end

  test "the variable inside the macro does not change a variable of the caller" do
    value = :mine

    capture_io(fn -> Toolkit.Debug.show(1 + 1) end)

    assert value == :mine
  end
end
