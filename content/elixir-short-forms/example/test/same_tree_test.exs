defmodule SameTreeTest do
  use ExUnit.Case, async: true

  @pairs [
    {"if ready, do: \"go\", else: \"wait\"", "if(ready, [{:do, \"go\"}, {:else, \"wait\"}])"},
    {"if count > 0 do\n  :some\nelse\n  :none\nend", "if count > 0, do: :some, else: :none"},
    {"if count > 0 do\n  :some\nelse\n  :none\nend", "if count > 0, [do: :some, else: :none]"},
    {"if count > 0 do\n  :some\nelse\n  :none\nend", "if(count > 0, [do: :some, else: :none])"},
    {"if count > 0 do\n  :some\nelse\n  :none\nend",
     "if(count > 0, [{:do, :some}, {:else, :none}])"},
    {"String.split(text, \",\", trim: true)", "String.split(text, \",\", [{:trim, true}])"},
    {"def double(x), do: x * 2", "def(double(x), [{:do, x * 2}])"},
    {"for {name, stock} <- products, stock > 0, do: name",
     "for({name, stock} <- products, stock > 0, [{:do, name}])"},
    {"from p in Product, where: p.stock < 10, select: p.name",
     "from(p in Product, [{:where, p.stock < 10}, {:select, p.name}])"},
    {"def greet(name) when is_binary(name) do\n  \"Hello, \" <> name\nend",
     "def(greet(name) when is_binary(name), [{:do, \"Hello, \" <> name}])"},
    {"if x, do: 2", "if(x, [do: 2])"},
    {"if x do 2 end", "if(x, [do: 2])"},
    {"if x do: 2", "if(x([do: 2]))"},
    {"IO.inspect if x do 2 end", "IO.inspect(if(x), [do: 2])"},
    {"IO.inspect(if x do 2 end)", "IO.inspect(if(x, [do: 2]))"},
    {"IO.inspect if(x, do: 2)", "IO.inspect(if(x, [do: 2]))"},
    {"IO.inspect if true do\n  :a\nend", "IO.inspect(if(true), [do: :a])"},
    {"IO.puts \"a\" <> \"b\"", "IO.puts(\"a\" <> \"b\")"},
    {"String.upcase \"abc\" |> String.reverse()", "String.upcase(\"abc\" |> String.reverse())"},
    {"Enum.map [1, 2], fn n -> n * 2 end |> Enum.sum()",
     "Enum.map([1, 2], fn n -> n * 2 end |> Enum.sum())"},
    {"try do\n  risky()\nrescue\n  error -> {:error, error}\nafter\n  cleanup()\nend",
     "try([do: risky(), rescue: (error -> {:error, error}), after: cleanup()])"},
    {"def add(a, b), do: a + b", "def add(a, b) do\n  a + b\nend"},
    {"pipeline :browser do\n  plug :accepts, [\"html\"]\nend",
     "pipeline(:browser, [do: plug(:accepts, [\"html\"])])"},
    {"plug :accepts, [\"html\"]", "plug(:accepts, [\"html\"])"},
    {"scope \"/\", ShopWeb do\n  get \"/\", PageController, :home\nend",
     "scope(\"/\", ShopWeb, [do: get(\"/\", PageController, :home)])"},
    {"get \"/\", PageController, :home", "get(\"/\", PageController, :home)"},
    {"live \"/counter\", CounterLive", "live(\"/counter\", CounterLive)"},
    {"schema \"products\" do\n  field :price, :decimal\nend",
     "schema(\"products\", [do: field(:price, :decimal)])"},
    {"field :price, :decimal", "field(:price, :decimal)"},
    {"belongs_to :user, User", "belongs_to(:user, User)"},
    {"describe \"area\" do\n  test \"adds one\" do\n    assert 1 + 1 == 2\n  end\nend",
     "describe(\"area\", [do: test(\"adds one\", [do: assert(1 + 1 == 2)])])"},
    {"config :shop, Shop.Repo, pool_size: 10", "config(:shop, Shop.Repo, [pool_size: 10])"},
    {"use ShopWeb, :controller", "use(ShopWeb, :controller)"},
    {"@timeout 5_000", "@(timeout(5_000))"}
  ]

  for {short, long} <- @pairs do
    test "#{inspect(short)} gives the same tree as #{inspect(long)}" do
      assert tree(unquote(short)) == tree(unquote(long))
    end
  end

  test "when is the first argument of def, with the head and the guard as its arguments" do
    assert {:def, _, [{:when, _, [{:greet, _, _}, {:is_binary, _, _}]}, [do: _]]} =
             Code.string_to_quoted!("def greet(name) when is_binary(name), do: name")
  end

  test "use returns a require and a call of __using__/1" do
    expanded =
      "use ShopWeb, :controller"
      |> Code.string_to_quoted!()
      |> Macro.expand_once(__ENV__)

    assert expanded |> lines() |> Enum.map(&Macro.to_string/1) == [
             "require ShopWeb",
             "ShopWeb.__using__(:controller)"
           ]
  end

  defp lines({:__block__, _, expressions}), do: Enum.flat_map(expressions, &lines/1)
  defp lines(expression), do: [expression]

  defp tree(code) do
    code
    |> Code.string_to_quoted!()
    |> Macro.prewalk(&Macro.update_meta(&1, fn _ -> [] end))
  end
end
