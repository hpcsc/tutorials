Code.require_file("../tools/widget_data.exs", __DIR__)

defmodule WidgetDataTest do
  use ExUnit.Case, async: true

  test "the data in app.js is the data that tools/widget_data.exs builds from the stored runs" do
    script = File.read!(Path.expand("../../app.js", __DIR__))
    [_whole, json] = Regex.run(~r/^const DATA = (.*);$/m, script)

    assert JSON.decode!(json) == WidgetData.build() |> JSON.encode!() |> JSON.decode!()
  end
end
