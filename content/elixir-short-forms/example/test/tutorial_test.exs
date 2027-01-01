defmodule TutorialTest do
  use ExUnit.Case, async: true

  @tutorial Path.expand("../../index.md", __DIR__)

  doctest_file(@tutorial)

  test "the text shows the code of each module" do
    text = File.read!(@tutorial)

    for file <- Path.wildcard(Path.expand("../lib/*.ex", __DIR__)) do
      assert text =~ "```elixir\n" <> File.read!(file) <> "```",
             "the tutorial does not show the code of #{Path.basename(file)}"
    end
  end
end
