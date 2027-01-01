defmodule Toolkit.GreeterTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  @text File.read!(Path.expand("../../../index.md", __DIR__))
  @first_version ~r/```elixir\n(defmodule Toolkit\.Greeter do\n  defmacro __using__\(_opts\).*?\n)```/s

  test "use Toolkit.Greeter gives the module the function hello/0" do
    assert Lending.Desk.hello() == "Hello"
    assert Lending.Desk.__info__(:functions) == [hello: 0]
  end

  test "the first version in the text, with no options, gives the same function" do
    code = first_version("FirstGreeter")

    Code.compile_string(code <> "\ndefmodule FirstDesk do\n  use FirstGreeter\nend")
    first_desk = Module.concat([FirstDesk])

    assert first_desk.hello() == "Hello"
    assert first_desk.__info__(:functions) == [hello: 0]
    assert code =~ "def hello, do: \"Hello\""
  end

  test "without defoverridable, the function of the caller never runs" do
    code =
      first_version("PlainGreeter") <>
        """
        defmodule PlainDesk do
          use PlainGreeter

          def hello, do: "Hello, visitor"
        end
        """

    warning = capture_io(:stderr, fn -> Code.compile_string(code) end)

    assert warning =~ "this clause for hello/0 cannot match because a previous clause"
    assert Module.concat([PlainDesk]).hello() == "Hello"
  end

  test "the option text: changes the function" do
    assert Lending.NightDesk.hello() == "Good evening"
  end

  test "a module replaces the default, and super/0 calls it" do
    assert Lending.VisitorDesk.hello() == "Hello, visitor"
    assert Lending.VisitorDesk.__info__(:functions) == [hello: 0]
  end

  defp first_version(name) do
    [[code]] = Regex.scan(@first_version, @text, capture: :all_but_first)
    String.replace(code, "Toolkit.Greeter", name)
  end
end
