defmodule TablesTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  @text File.read!(Path.expand("../../index.md", __DIR__))

  for [call, result] <-
        Regex.scan(~r/^\| `(Clause\.first_match\(.*?\))` \| `(.*?)` \|/m, @text,
          capture: :all_but_first
        ) do
    test "#{call} returns #{result}" do
      assert eval(unquote(call)) == eval(unquote(result))
    end
  end

  for [value, elixir, python] <-
        Regex.scan(
          ~r/^\| `(.*?)`(?:, or `None` in Python)? \| `(.*?)` \| `(.*?)` \|$/m,
          @text
          |> String.split("| The value `v` |")
          |> List.last()
          |> String.split("\n\n")
          |> hd(),
          capture: :all_but_first
        ) do
    test "#{value} || \"default\" gives #{elixir}, and Python gives #{python}" do
      assert eval(~s(#{unquote(value)} || "default")) == eval(unquote(elixir))

      falsy_in_python = unquote(value) in ["nil", "false", "0", ~s(""), "[]"]
      assert unquote(python) == if(falsy_in_python, do: ~s("default"), else: unquote(value))
    end
  end

  test "the tables above have a row for each value" do
    assert length(Regex.scan(~r/^\| `Clause\.first_match/m, @text)) == 8
    assert @text =~ "| `\"Ann\"` | `\"Ann\"` | `\"Ann\"` |"
  end

  test "the long form of the first line gives the same value" do
    for code <- [
          ~S|if ready, do: "go", else: "wait"|,
          ~S|if(ready, [{:do, "go"}, {:else, "wait"}])|
        ] do
      assert Code.eval_string(code, ready: true) |> elem(0) == "go"
      assert Code.eval_string(code, ready: false) |> elem(0) == "wait"
      assert @text =~ "\n" <> code <> "\n"
    end
  end

  test "the goal module has one function for each arity, and refuses an unknown currency" do
    assert PriceList.__info__(:functions) == [parse: 1, parse: 2]
    assert LongPriceList.__info__(:functions) == PriceList.__info__(:functions)

    for text <- ["Pen,250\nInk", "Pen,250,3\n\nCap,90", ""], currency <- ["AUD", "USD"] do
      assert LongPriceList.parse(text, currency) == PriceList.parse(text, currency)
    end

    assert PriceList.parse("Pen,250", "USD") == [{:ok, %{name: "Pen", price: "250 USD"}}]
  end

  test "a call without parentheses takes the pipe into its last argument" do
    assert capture_io(fn -> eval(~S|IO.puts "a" <> "b"|) end) == "ab\n"
    assert eval(~S/String.upcase "abc" |> String.reverse()/) == "CBA"
    assert eval("Enum.map([1, 2], fn n -> n * 2 end) |> Enum.sum()") == 6

    assert_raise Protocol.UndefinedError, fn ->
      eval("Enum.map [1, 2], fn n -> n * 2 end |> Enum.sum()")
    end
  end

  test "a block after the wrong call stops the compile" do
    for code <- ["if x do: 2", "IO.inspect if x do 2 end"] do
      assert compile_error("x = true\n" <> code) =~ "undefined function if/1"
    end

    for code <- ["IO.inspect(if x do 2 end)", "IO.inspect if(x, do: 2)"] do
      assert capture_io(fn -> assert eval("x = true\n" <> code) == 2 end) == "2\n"
    end
  end

  test "a capture needs &1 and cannot contain a capture" do
    assert compile_error("&(&2 + 1)") =~ "capture argument &2 cannot be defined without &1"
    assert compile_error("&(&1 + &(&1))") =~ "nested captures are not allowed"
  end

  defmodule Dot do
    def key(x), do: x.name
    def call(x), do: x.name()
  end

  defmodule Named do
    def name, do: :called
  end

  test "the form of the dot selects a key or a call" do
    assert Dot.key(%{name: "Ann"}) == "Ann"
    assert Dot.call(Named) == :called

    assert {"Ann", warning} = with_io(:stderr, fn -> Dot.call(%{name: "Ann"}) end)
    assert warning =~ "using module.function() notation (with parentheses) to fetch map field"

    assert {:called, warning} = with_io(:stderr, fn -> Dot.key(Named) end)
    assert warning =~ "using map.field notation (without parentheses) to invoke function"

    assert_raise BadMapError, fn -> Dot.key(nil) end
    assert_raise UndefinedFunctionError, fn -> Dot.call(nil) end
  end

  test "and, or and not need a boolean, and raise different errors" do
    for code <- ["x = 0; x or true", "x = 0; x and true"] do
      assert_raise BadBooleanError, fn -> eval(code) end
    end

    assert_raise ArgumentError, fn -> eval("x = 0; not x") end
  end

  test "_name binds a value, and _ does not" do
    assert {1, warning} = with_io(:stderr, fn -> eval("_a = 1; _a") end)
    assert warning =~ "the underscored variable \"_a\" is used after being set"

    assert eval("{_, _} = {1, 2}") == {1, 2}

    capture_io(:stderr, fn ->
      assert eval("{_a, _a} = {1, 1}") == {1, 1}
      assert_raise MatchError, fn -> eval("{_a, _a} = {1, 2}") end
    end)
  end

  test "most sigils make their value when the code compiles" do
    assert ~S|~w(pen ink)a| |> Code.string_to_quoted!() |> Macro.expand_once(__ENV__) ==
             [:pen, :ink]
  end

  defp eval(code), do: code |> Code.eval_string() |> elem(0)

  defp compile_error(code) do
    capture_io(:stderr, fn ->
      error =
        assert_raise CompileError, fn -> Code.eval_string(code) end

      IO.write(:stderr, Exception.message(error))
    end)
  end
end
