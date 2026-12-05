defmodule DeskTest do
  use ExUnit.Case, async: true

  @app_js Path.expand("../../app.js", __DIR__)
  @external_resource @app_js

  @source File.read!(@app_js)
  @forms JSON.decode!(Regex.run(~r/^const FORMS = (\[.*?\n\]);$/sm, @source) |> List.last())
  @readings JSON.decode!(Regex.run(~r/^const READINGS = (\{.*?\n\});$/sm, @source) |> List.last())

  for form <- @forms do
    @form form

    test "the explorer gives one tree for all steps of #{form["id"]}" do
      [first | rest] = Enum.map(@form["steps"], &tree(&1["code"]))

      for {step, other} <- Enum.zip(tl(@form["steps"]), rest) do
        assert other == first, "the step #{inspect(step["name"])} changes the tree"
      end
    end

    test "the explorer shows the real tree of #{form["id"]}" do
      code = hd(@form["steps"])["code"]

      assert inspect(tree(code), pretty: true, width: 64) == @form["ast"]
    end

    if form["expand"] do
      test "the explorer shows the real expansion of #{form["id"]}" do
        ast = Code.string_to_quoted!(hd(@form["steps"])["code"])

        expanded =
          case @form["expand"] do
            "once" -> Macro.expand_once(ast, __ENV__)
            "all" -> Macro.prewalk(ast, &Macro.expand(&1, __ENV__))
          end

        assert expanded |> lines() |> Enum.map_join("\n", &Macro.to_string/1) == @form["expanded"]
      end
    end
  end

  for {set, rows} <- @readings, row <- rows do
    @row row

    test "the #{set} widget reads #{inspect(row["code"])} as #{inspect(row["reading"])}" do
      assert tree(@row["code"]) == tree(@row["reading"])
    end
  end

  defp lines({:__block__, _, expressions}), do: Enum.flat_map(expressions, &lines/1)
  defp lines(expression), do: [expression]

  defp tree(code) do
    code
    |> Code.string_to_quoted!()
    |> Macro.prewalk(&Macro.update_meta(&1, fn _ -> [] end))
  end
end
