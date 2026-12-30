defmodule TutorialTest do
  use ExUnit.Case, async: false

  @tutorial Path.expand("../../index.md", __DIR__)

  setup do
    :ok = Ecto.Adapters.SQL.Sandbox.checkout(Studio.Repo)
  end

  doctest_file(@tutorial)

  defp indent(block, spaces) do
    block
    |> String.split("\n")
    |> Enum.map_join("\n", fn
      "" -> ""
      line -> String.duplicate(" ", spaces) <> line
    end)
  end

  test "each Elixir block that is not an IEx session is code from the example project" do
    sources =
      Path.wildcard(Path.expand("../{lib,test,config,priv}/**/*.{ex,exs}", __DIR__))
      |> Enum.concat([Path.expand("../mix.exs", __DIR__)])
      |> Enum.map(&File.read!/1)

    blocks =
      ~r/```elixir\n(.*?)```/s
      |> Regex.scan(File.read!(@tutorial), capture: :all_but_first)
      |> Enum.map(fn [block] -> String.trim_trailing(block) end)
      |> Enum.reject(&(&1 |> String.trim_leading() |> String.starts_with?("iex>")))

    assert length(blocks) > 10

    for block <- blocks do
      assert Enum.any?(sources, fn source ->
               Enum.any?([0, 2, 4, 6, 8], &String.contains?(source, indent(block, &1)))
             end),
             "this block is not in the example project:\n#{block}"
    end
  end
end
