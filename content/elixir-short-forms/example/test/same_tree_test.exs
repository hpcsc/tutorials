defmodule SameTreeTest do
  use ExUnit.Case, async: true

  @pairs [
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
