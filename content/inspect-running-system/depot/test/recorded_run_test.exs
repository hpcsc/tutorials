Code.require_file("../tools/recorded_run.exs", __DIR__)

defmodule RecordedRunTest do
  use ExUnit.Case

  @moduletag timeout: 300_000

  test "a new run of the node has the facts of the recorded run" do
    stored =
      Path.expand("../tools/recorded_run.json", __DIR__) |> File.read!() |> JSON.decode!()

    fresh = RecordedRun.build() |> JSON.encode!() |> JSON.decode!()

    assert fresh["facts"] == stored["facts"]
  end
end
