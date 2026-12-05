defmodule TutorialTest do
  use ExUnit.Case, async: true

  doctest_file(Path.expand("../../index.md", __DIR__))
end
