defmodule TutorialTest do
  use ExUnit.Case

  @tutorial Path.expand("../../index.md", __DIR__)
  @recorded Path.expand("../tools/recorded_run.json", __DIR__)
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

  defp recorded, do: @recorded |> File.read!() |> JSON.decode!()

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
    recorded = recorded()["sessions"]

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
    remote = recorded()["remote"]
    recorded = Enum.map(remote["lines"], &"#{&1["input"]}\n#{&1["output"]}")

    [block] = Enum.filter(blocks("console"), &String.starts_with?(&1, "iex(#{remote["target"]})"))

    assert entries(block, remote["target"]) == recorded
  end

  test "the remote shell session of section 1 gives the output in the text" do
    [first, second | _] = Enum.filter(blocks("console"), &String.starts_with?(&1, "$ iex --name"))
    [_command, start_counter] = entries(first, "demo@127.0.0.1")
    [_command | typed] = entries(second, "demo@127.0.0.1")

    LiveNode.start_origin("tools")

    {:ok, _peer, node} =
      :peer.start(%{name: :demo, host: ~c"127.0.0.1", longnames: true, wait_boot: 30_000})

    :ok = :erpc.call(node, :code, :add_pathsa, [:code.get_path()])
    {:ok, _apps} = :erpc.call(node, :application, :ensure_all_started, [:elixir])
    [input | _output] = String.split(start_counter, "\n")

    spawn(fn ->
      :erpc.call(node, :timer, :apply_after, [
        0,
        Code,
        :eval_string,
        [input <> "; Process.sleep(:infinity)"]
      ])
    end)

    Process.sleep(500)
    lines = Enum.map_join(typed, "", &(&1 |> String.split("\n") |> hd() |> Kernel.<>("\n")))
    output = LiveNode.remote_shell(node, lines, :iex, "ops_section1")

    for entry <- typed do
      [_input | expected] = String.split(entry, "\n")
      assert output =~ ~r/^iex\(demo@127.0.0.1\)\d+> #{Regex.escape(Enum.join(expected, "\n"))}$/m
    end
  end
end
