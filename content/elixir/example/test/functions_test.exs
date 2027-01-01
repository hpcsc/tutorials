defmodule FunctionsTest do
  use ExUnit.Case, async: true

  describe "clauses" do
    test "Elixir runs the first clause whose pattern matches" do
      assert Geometry.area({:square, 3}) == 9
      assert Geometry.area({:circle, 1}) == 3.14
    end

    test "no clause matches an unknown shape" do
      error =
        assert_raise FunctionClauseError, fn -> Geometry.area(Enum.random([{:hexagon, 1}])) end

      assert Exception.message(error) =~ "no function clause matching in Geometry.area/1"
    end
  end

  describe "guards" do
    test "a guard adds a condition to a clause" do
      assert Sign.describe(-3) == "negative"
      assert Sign.describe(0) == "zero"
      assert Sign.describe(5) == "positive"
    end

    test "an error inside a guard makes the guard fail, and Elixir tries the next clause" do
      kind = fn
        x when map_size(x) > 0 -> :map
        _ -> :other
      end

      assert kind.(Enum.random([[1, 2]])) == :other
      assert_raise BadMapError, fn -> map_size(Enum.random([[1, 2]])) end
    end

    test "a value that fails every guard matches no clause" do
      assert_raise FunctionClauseError, fn -> Sign.describe(Enum.random([2.5])) end
      assert_raise FunctionClauseError, fn -> Sign.describe(Enum.random(["7"])) end
    end

    test "the pattern 0 does not match the float 0.0" do
      assert_raise FunctionClauseError, fn -> Sign.describe(Enum.random([0.0])) end
    end
  end

  describe "short forms" do
    test "a do-end block and do: give the same call of def" do
      strip = fn ast -> Macro.prewalk(ast, &Macro.update_meta(&1, fn _ -> [] end)) end

      one_line = quote(do: def(area(shape), do: shape))

      block =
        quote do
          def area(shape) do
            shape
          end
        end

      assert strip.(one_line) == strip.(block)

      assert strip.(block) ==
               {:def, [],
                [{:area, [], [{:shape, [], __MODULE__}]}, [do: {:shape, [], __MODULE__}]]}
    end
  end

  describe "default arguments" do
    test "a default argument makes two functions" do
      assert Greeter.hello("Ann") == "Hello, Ann!"
      assert Greeter.hello("Ann", "Hi") == "Hi, Ann!"
      assert Greeter.__info__(:functions) == [hello: 1, hello: 2]
    end
  end

  describe "anonymous functions" do
    test "the dot calls a function in a variable" do
      double = fn x -> x * 2 end

      assert double.(4) == 8
      assert Enum.map([1, 2, 3], &(&1 * 2)) == [2, 4, 6]
      assert Enum.map(["a", "b"], &String.upcase/1) == ["A", "B"]
    end
  end

  describe "the pipe" do
    test "the pipe gives the left value as the first argument" do
      result = "the cat the dog" |> String.split() |> Enum.uniq() |> Enum.sort() |> Enum.join(" ")

      assert result == "cat dog the"
    end

    test "the pipe is a macro that writes a nested call" do
      piped = quote(do: "a b" |> String.split() |> length())

      expanded = Macro.prewalk(piped, &Macro.expand(&1, __ENV__))

      assert Macro.to_string(expanded) == ~s{length(String.split("a b"))}
    end
  end

  describe "recursion" do
    test "a tail call loops over a million elements" do
      assert MyList.sum(Enum.to_list(1..1_000_000)) == 500_000_500_000
    end

    test "a body call also works for a million elements, because the stack grows on the heap" do
      assert MyList.body_sum(Enum.to_list(1..1_000_000)) == 500_000_500_000
    end
  end
end
