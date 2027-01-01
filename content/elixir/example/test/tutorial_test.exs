defmodule TutorialTest do
  use ExUnit.Case, async: true

  @tutorial Path.expand("../../index.md", __DIR__)
  @project Path.expand("..", __DIR__)

  defp sources do
    [
      Path.join(@project, "mix.exs")
      | Path.wildcard(Path.join(@project, "{lib,test}/**/*.{ex,exs}"))
    ]
    |> Enum.map(&File.read!/1)
  end

  defp blocks do
    ~r/^```elixir\n(.*?)^```/ms
    |> Regex.scan(File.read!(@tutorial), capture: :all_but_first)
    |> List.flatten()
    |> Enum.reject(&String.starts_with?(&1, "iex>"))
  end

  defp without_last_line(block) do
    block |> String.trim_trailing() |> String.split("\n") |> Enum.drop(-1)
  end

  defp indent(lines, spaces) do
    Enum.map_join(lines, "\n", fn
      "" -> ""
      line -> String.duplicate(" ", spaces) <> line
    end)
  end

  test "each Elixir block that is not an IEx session is code from the project" do
    sources = sources()
    blocks = blocks()

    assert length(blocks) > 20

    for block <- blocks do
      lines = without_last_line(block)

      assert Enum.any?(sources, fn source ->
               Enum.any?(Enum.to_list(0..12//2), &String.contains?(source, indent(lines, &1)))
             end),
             "this block is not in the project:\n#{block}"
    end
  end
end
