defmodule TutorialTest do
  use ExUnit.Case, async: true

  @tutorial Path.expand("../../index.md", __DIR__)
  @described ~w(lending/book_lent.ex lending/lend_book.ex lending/return_book.ex)

  test "the text shows the code of each module, except three structs that it describes" do
    text = File.read!(@tutorial)
    lib = Path.expand("../lib", __DIR__)

    files =
      Path.wildcard(lib <> "/**/*.ex") |> Enum.map(&Path.relative_to(&1, lib))

    for file <- files -- @described do
      assert text =~ "```elixir\n" <> File.read!(Path.join(lib, file)) <> "```",
             "the tutorial does not show the code of lib/#{file}"
    end
  end
end
