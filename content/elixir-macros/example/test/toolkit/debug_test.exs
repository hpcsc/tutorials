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

  defmodule Leak do
    defmacro show(expression) do
      code = Macro.to_string(expression)

      quote do
        var!(value) = unquote(expression)
        IO.puts(unquote(code) <> " = " <> inspect(var!(value)))
        var!(value)
      end
    end
  end

  test "a macro with var! changes the variable of the caller" do
    require Leak

    capture_io(fn ->
      value = :mine
      assert value == :mine

      Leak.show(1 + 1)
      assert value == 2
    end)
  end
end
