Code.require_file("../tools/widget_data.exs", __DIR__)

defmodule WidgetDataTest do
  use ExUnit.Case

  @moduletag timeout: 300_000

  defp stored do
    script = File.read!(Path.expand("../../app.js", __DIR__))
    [_whole, json] = Regex.run(~r/^const DATA = (.*);$/m, script)
    JSON.decode!(json)
  end

  defp text_of(data) do
    for problem <- data["desk"]["problems"] do
      steps = Enum.map(problem["steps"], &Map.take(&1, ["title", "input", "found", "cost"]))
      problem |> Map.take(["id", "title", "symptom", "focus"]) |> Map.put("steps", steps)
    end
  end

  test "a new run of the node has the facts of the run in app.js, and the same text" do
    fresh = WidgetData.build() |> JSON.encode!() |> JSON.decode!()

    assert fresh["facts"] == stored()["facts"]
    assert text_of(fresh) == text_of(stored())
  end
end
