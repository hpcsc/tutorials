defmodule MatchTest do
  use ExUnit.Case, async: true

  describe "binding" do
    test "a new binding does not change the old value" do
      a = [1, 2, 3]
      b = a ++ [4]

      assert a == [1, 2, 3]
      assert b == [1, 2, 3, 4]
    end

    test "a new list shares its tail with the old list" do
      tail = [2, 3]
      list = [1 | tail]

      assert list == [1, 2, 3]
      assert :erts_debug.same(tl(list), tail)
    end
  end

  describe "closures" do
    test "a closure keeps the value that the variable had" do
      x = 1
      f = fn -> x end
      x = 2

      assert f.() == 1
      assert x == 2
    end

    test "each closure of a comprehension keeps its own value" do
      funcs = Enum.map(0..2, fn i -> fn -> i end end)

      assert Enum.map(funcs, fn f -> f.() end) == [0, 1, 2]
    end
  end

  describe "patterns" do
    test "a match binds the variables of the pattern" do
      {:ok, value} = {:ok, 42}

      assert value == 42
    end

    test "a match that fails raises MatchError" do
      error = assert_raise MatchError, fn -> {:ok, _value} = Enum.random([{:error, :timeout}]) end

      assert Exception.message(error) ==
               "no match of right hand side value:\n\n    {:error, :timeout}\n"
    end

    test "the pin operator uses the value that the variable has" do
      expected = :ok
      {^expected, n} = {:ok, 1}

      assert n == 1
      assert_raise MatchError, fn -> {^expected, _} = Enum.random([{:error, 1}]) end
    end

    test "a match without the pin operator binds the variable again" do
      expected = :ok
      assert expected == :ok
      {expected, n} = {:error, 1}

      assert {expected, n} == {:error, 1}
    end

    test "list, string and map patterns" do
      [head | tail] = [1, 2, 3]
      "GET " <> path = "GET /users/7"
      %{name: name} = %{name: "Ann", age: 30}

      assert {head, tail} == {1, [2, 3]}
      assert path == "/users/7"
      assert name == "Ann"
    end

    test "case selects the first clause whose pattern matches" do
      price_of = fn delivery ->
        price =
          case delivery do
            {:letter, _grams} -> 150
            {:parcel, grams} -> 500 + div(grams, 1_000) * 200
          end

        price
      end

      assert price_of.({:parcel, 2_500}) == 900
      assert_raise CaseClauseError, fn -> price_of.(Enum.random([{:drone, 200}])) end
    end
  end
end
