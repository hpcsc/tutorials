defmodule Lending.LimitsTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  test "each function gets the value that the attribute has at its line" do
    assert Lending.Limits.member_max_loans() == 3
    assert Lending.Limits.staff_max_loans() == 5
  end

  test "an attribute with accumulate: true keeps all values, the newest first" do
    assert Lending.Hours.open_days() == [:tuesday, :monday]
  end

  test "the body of a module runs when the module compiles, and a function runs when it is called" do
    code = """
    defmodule BodyExample do
      IO.puts("body")
      def run, do: IO.puts("function")
    end
    """

    assert capture_io(fn -> Code.compile_string(code) end) == "body\n"
    assert capture_io(fn -> Module.concat([BodyExample]).run() end) == "function\n"
  end

  test "only the persisted attribute stays after the compile" do
    attributes = Lending.Limits.__info__(:attributes)

    assert attributes[:policy_version] == [2]
    refute Keyword.has_key?(attributes, :max_loans)
  end

  test "the moduledoc goes into the Docs chunk" do
    {:docs_v1, _, _, _, moduledoc, _, _} = Code.fetch_docs(Lending.Limits)

    assert moduledoc == %{"en" => "The loan limits of the library."}
  end

  test "the attributes cannot be read after the compile" do
    assert_raise ArgumentError, ~r/the module Lending.Limits is already compiled/, fn ->
      Module.get_attribute(Lending.Limits, :max_loans)
    end
  end

  test "a struct literal calls __struct__/1 of the module when the code compiles" do
    code = "defmodule Early do\n  def build, do: %Late{}\nend"

    assert_raise CompileError, fn -> Code.compile_string(code) end
  end
end
