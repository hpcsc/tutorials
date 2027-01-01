defmodule Toolkit.ExpansionTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  defp expand_once(quoted) do
    env =
      for module <- [Toolkit.Debug, Toolkit.Greeter, Toolkit.Router], reduce: __ENV__ do
        env ->
          {:ok, env} = Macro.Env.define_require(env, [], module)
          env
      end

    quoted |> Macro.expand_once(env) |> Macro.to_string() |> unwrap()
  end

  defp unwrap("(\n" <> block) do
    block
    |> String.trim_trailing("\n)")
    |> String.split("\n")
    |> Enum.map_join("\n", &String.replace_prefix(&1, "  ", ""))
  end

  defp unwrap(code), do: code

  test "show returns the code, the text of the code and the value" do
    assert expand_once(quote do: Toolkit.Debug.show(x * 21)) ==
             """
             value = x * 21
             IO.puts("x * 21" <> " = " <> inspect(value))
             value\
             """
  end

  test "if expands to a case, and the pipe to a nested call" do
    assert expand_once(quote do: if(ready, do: :go, else: :wait)) ==
             """
             case ready do
               x when :erlang.orelse(:erlang."=:="(x, false), :erlang."=:="(x, nil)) -> :wait
               _ -> :go
             end\
             """

    assert expand_once(quote do: [1, 2] |> Enum.map(&(&1 * 2))) == "Enum.map([1, 2], &(&1 * 2))"
  end

  test "use expands to a require and a call of __using__/1, and that call to the returned code" do
    assert expand_once(quote do: use(Toolkit.Greeter)) ==
             "require Toolkit.Greeter\nToolkit.Greeter.__using__([])"

    assert expand_once(quote do: Toolkit.Greeter.__using__([])) =~
             "def hello do\n  \"Hello\"\nend"

    assert expand_once(quote do: use(Toolkit.Router)) ==
             "require Toolkit.Router\nToolkit.Router.__using__([])"

    assert expand_once(quote do: Toolkit.Router.__using__([])) ==
             """
             import Toolkit.Router, only: [route: 2]
             Module.register_attribute(__MODULE__, :routes, accumulate: true)
             @before_compile Toolkit.Router\
             """
  end

  test "Elixir expands the whole module body, runs it from the top, and then calls the hook" do
    code = """
    defmodule Order.Library do
      defmacro route(name) do
        IO.puts("expand \#{name}")
        quote do: IO.puts("run \#{unquote(name)}")
      end

      defmacro __before_compile__(_env) do
        IO.puts("hook")
        :ok
      end
    end

    defmodule Order.Caller do
      import Order.Library
      @before_compile Order.Library

      route(:first)
      route(:second)
    end
    """

    assert capture_io(fn -> Code.compile_string(code) end) ==
             "expand first\nexpand second\nrun first\nrun second\nhook\n"
  end
end
