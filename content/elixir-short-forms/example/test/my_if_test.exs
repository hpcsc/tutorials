defmodule MyIfTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  require MyIf

  test "the function gets the values of both branches, so both branches run" do
    output =
      capture_io(fn ->
        result =
          MyIf.function_if true do
            IO.puts("then branch ran")
            :then
          else
            IO.puts("else branch ran")
            :else
          end

        assert result == :then
      end)

    assert output == "then branch ran\nelse branch ran\n"
  end

  test "the macro gets the code of the branches, so only one branch runs" do
    output =
      capture_io(fn ->
        result =
          MyIf.macro_if nil do
            IO.puts("then branch ran")
            :then
          else
            IO.puts("else branch ran")
            :else
          end

        assert result == :else
      end)

    assert output == "else branch ran\n"
  end
end
