defmodule DebugTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  require Debug

  describe "show" do
    test "prints the code and its value, then returns the value" do
      output = capture_io(fn -> assert Debug.show(1 + 2 * 3) == 7 end)

      assert output == "1 + 2 * 3 = 7\n"
    end

    test "the variable of the macro does not change the variable of the caller" do
      result = :mine
      capture_io(fn -> Debug.show(1 + 1) end)

      assert result == :mine
    end
  end
end
