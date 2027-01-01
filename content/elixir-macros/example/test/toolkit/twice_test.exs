defmodule Toolkit.TwiceTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO
  import Toolkit.Twice

  test "the macro puts the code of its argument in two times" do
    assert quote(do: twice(IO.puts("hello")))
           |> Macro.expand_once(__ENV__)
           |> Macro.to_string() == ~s[IO.puts("hello")\nIO.puts("hello")]

    assert capture_io(fn -> twice(IO.puts("hello")) end) == "hello\nhello\n"
  end

  test "a function with the same call runs the print one time" do
    twice = fn value -> {value, value} end

    assert capture_io(fn -> assert twice.(IO.puts("hello")) == {:ok, :ok} end) == "hello\n"
  end
end
