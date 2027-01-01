defmodule Library.TutorialTest do
  use ExUnit.Case, async: false

  @sections "../../../index.md"
            |> Path.expand(__DIR__)
            |> File.read!()
            |> String.split(~r/^## /m)
            |> Map.new(fn section -> {section |> String.split(".") |> hd(), section} end)

  defp blocks(number) do
    ~r/```elixir\n(.*?)```/s
    |> Regex.scan(@sections[number], capture: :all_but_first)
    |> List.flatten()
  end

  defp indent(block, spaces) do
    String.replace(block, ~r/^(?=.)/m, String.duplicate(" ", spaces))
  end

  test "the walk lends one book and refuses the second loan" do
    {:ok, _apps} = Application.ensure_all_started(:commanded)

    Application.put_env(:library, Walk.App,
      event_store: [adapter: Commanded.EventStore.Adapters.InMemory]
    )

    walk = Enum.map(blocks("2"), &String.replace(&1, "Library", "Walk"))

    walk
    |> Enum.filter(&String.starts_with?(&1, "defmodule"))
    |> Enum.join("\n")
    |> Code.compile_string()

    start_supervised!(Walk.App)

    sessions = Enum.filter(walk, &(&1 =~ "#=>"))
    assert length(sessions) == 4

    for session <- sessions do
      [code, expected] = String.split(session, "#=> ")
      {result, _binding} = Code.eval_string("alias Walk.{App, LendBook}\n" <> code)

      assert inspect(result) == String.trim(expected)
    end
  end

  test "each module and function in its last form is code from this project" do
    sources =
      "../../{lib,test}/**/*.{ex,exs}"
      |> Path.expand(__DIR__)
      |> Path.wildcard()
      |> Enum.map(&File.read!/1)

    code =
      for number <- ~w(5 9 10 11 12),
          block <- blocks(number),
          block =~ ~r/\A(def|project)/,
          not (block =~ "defp aliases" or block =~ "# interested?/1"),
          do: String.trim_trailing(block)

    assert length(code) > 12

    for block <- code do
      assert Enum.any?(sources, fn source ->
               Enum.any?([0, 2], &String.contains?(source, indent(block, &1)))
             end),
             "this block is not in the project:\n#{block}"
    end
  end
end
