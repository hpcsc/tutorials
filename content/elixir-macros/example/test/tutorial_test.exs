defmodule TutorialTest do
  use ExUnit.Case, async: true

  @tutorial Path.expand("../../index.md", __DIR__)

  test "the text shows the code of each module" do
    text = File.read!(@tutorial)
    lib = Path.expand("../lib", __DIR__)

    files =
      Path.wildcard(lib <> "/**/*.ex") |> Enum.map(&Path.relative_to(&1, lib))

    for file <- files do
      assert text =~ "```elixir\n" <> File.read!(Path.join(lib, file)) <> "```",
             "the tutorial does not show the code of lib/#{file}"
    end
  end
end
