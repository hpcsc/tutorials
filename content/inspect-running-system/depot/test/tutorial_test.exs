defmodule TutorialTest do
  use ExUnit.Case

  @tutorial Path.expand("../../index.md", __DIR__)
  @app Path.expand("../../app.js", __DIR__)
  @external_resource @tutorial

  @elixir_only Path.join(System.tmp_dir!(), "inspect-running-system-elixir-blocks.md")

  {lines, _inside} =
    @tutorial
    |> File.read!()
    |> String.split("\n")
    |> Enum.map_reduce(false, fn
      "```elixir", false -> {"```elixir", true}
      "```", true -> {"```", false}
      line, true -> {line, true}
      _line, false -> {"", false}
    end)

  File.write!(@elixir_only, Enum.join(lines, "\n"))
  doctest_file(@elixir_only)

  defp indent(block, spaces) do
    block
    |> String.split("\n")
    |> Enum.map_join("\n", fn
      "" -> ""
      line -> String.duplicate(" ", spaces) <> line
    end)
  end

  defp blocks(language) do
    ~r/```#{language}\n(.*?)```/s
    |> Regex.scan(File.read!(@tutorial), capture: :all_but_first)
    |> Enum.map(fn [block] -> String.trim_trailing(block) end)
  end

  defp entries(block, node) do
    prompt = ~r/^iex\(#{Regex.escape(node)}\)\d+> /m

    prompt
    |> Regex.split(block, trim: true)
    |> Enum.map(&String.trim_trailing/1)
  end

  defp data do
    [_whole, json] = Regex.run(~r/^const DATA = (.*);$/m, File.read!(@app))
    JSON.decode!(json)
  end

  test "each Elixir block that is not an IEx session is code from the example project" do
    sources =
      Path.wildcard(Path.expand("../{lib,test,config}/**/*.{ex,exs}", __DIR__))
      |> Enum.concat([Path.expand("../mix.exs", __DIR__)])
      |> Enum.map(&File.read!/1)

    elixir_blocks =
      Enum.reject(blocks("elixir"), &(&1 |> String.trim_leading() |> String.starts_with?("iex>")))

    assert length(elixir_blocks) > 5

    for block <- elixir_blocks do
      assert Enum.any?(sources, fn source ->
               Enum.any?([0, 2, 4], &String.contains?(source, indent(block, &1)))
             end),
             "this block is not in the example project:\n#{block}"
    end
  end

  test "each session on depot@127.0.0.1 in the text is in the recorded run" do
    data = data()

    steps =
      for problem <- data["desk"]["problems"], step <- problem["steps"], do: step["transcript"]

    recorded = steps ++ Enum.map(data["extra"], & &1["transcript"])

    sessions =
      blocks("console")
      |> Enum.filter(&String.starts_with?(&1, "iex(depot@127.0.0.1)"))
      |> Enum.flat_map(&entries(&1, "depot@127.0.0.1"))

    assert length(sessions) >= 15

    for entry <- sessions do
      assert entry in recorded, "this session is not in the recorded run:\n#{entry}"
    end
  end

  test "the remote shell session in the text is the recorded session" do
    remote = data()["remote"]
    recorded = Enum.map(remote["lines"], &"#{&1["input"]}\n#{&1["output"]}")

    [block] = Enum.filter(blocks("console"), &String.starts_with?(&1, "iex(#{remote["target"]})"))

    assert entries(block, remote["target"]) == recorded
  end
end
