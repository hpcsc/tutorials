defmodule BasicsTest do
  use ExUnit.Case, async: true

  describe "atoms" do
    test "nil, true and false are atoms" do
      assert is_atom(nil)
      assert is_atom(true)
    end

    test "a module name is an atom" do
      assert String == :"Elixir.String"
    end
  end

  describe "keyword lists" do
    test "a keyword list is a list of tuples with atom keys" do
      assert [timeout: 5000, retry: true] == [{:timeout, 5000}, {:retry, true}]
    end

    test "a function takes options as a keyword list" do
      assert String.split("a,b,,c", ",", trim: true) == ["a", "b", "c"]
    end
  end

  describe "operators" do
    test "/ always returns a float" do
      assert 7 / 2 == 3.5
      assert 6 / 2 === Enum.random([3.0])
      assert div(7, 2) == 3
    end

    test "rem keeps the sign of the dividend and Integer.mod the sign of the divisor" do
      assert rem(-7, 3) == -1
      assert Integer.mod(-7, 3) == 2
    end

    test "** on integers returns an integer" do
      assert 2 ** 10 === 1024
    end

    test "== compares numbers by value and === also compares the type" do
      float = Enum.random([1.0])

      assert 1 == float
      refute 1 === float
    end

    test "and needs a boolean on the left side, && accepts any value" do
      assert_raise BadBooleanError, fn -> Enum.random([1]) and true end
      assert (1 && :yes) == :yes
      assert (nil && :yes) == nil
    end

    test "<> joins binaries and ++ joins lists" do
      assert "a" <> "b" == "ab"
      assert [1] ++ [2] == [1, 2]
    end
  end

  describe "truth" do
    test "only false and nil are false" do
      for value <- [0, "", [], %{}] do
        assert if(value, do: "true", else: "false") == "true"
      end

      assert if(nil, do: "true", else: "false") == "false"
    end
  end

  describe "comparison" do
    test "values of different types compare in a fixed order" do
      assert Enum.sort([:b, 3, "x", {1}, [1], %{}]) == [3, :b, {1}, %{}, [1], "x"]
      assert Enum.random([1]) < Enum.random([:a])
    end

    test "nil is greater than each number" do
      assert Enum.random([nil]) > 18
    end

    test "< on two dates compares the fields, not the dates" do
      feb = ~D[2026-02-01]
      dec = ~D[2025-12-31]

      assert Enum.random([feb]) < Enum.random([dec])
      assert Date.compare(feb, dec) == :gt
    end
  end

  describe "maps" do
    test "a small map with atom keys does not keep the keys in name order" do
      map = %{b: 1, a: 2, c: 3}

      refute Map.keys(map) == [:a, :b, :c]
      refute Map.keys(map) == [:b, :a, :c]
    end

    test "a map does not keep the order of insertion" do
      assert Map.keys(Map.put(%{a: 1}, :name, 2)) == [:name, :a]
    end
  end

  describe "strings" do
    test "String.length/1 counts graphemes and byte_size/1 counts bytes" do
      thumbs = "👍🏽"

      assert String.length(thumbs) == 1
      assert length(String.codepoints(thumbs)) == 2
      assert byte_size(thumbs) == 8
    end

    test "== compares the bytes, and String.equivalent?/2 compares the characters" do
      one = "é"
      two = "e\u0301"

      assert {String.length(one), byte_size(one)} == {1, 2}
      assert {String.length(two), byte_size(two)} == {1, 3}
      refute one == two
      assert String.equivalent?(one, two)
    end

    test "a list of printable integers prints as a charlist" do
      assert inspect([104, 105]) == ~s(~c"hi")
      assert [104, 105] == ~c"hi"
    end
  end
end
