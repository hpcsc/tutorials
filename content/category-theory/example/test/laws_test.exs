defmodule LawsTest do
  use ExUnit.Case, async: true

  defp double(number), do: number * 2
  defp add_one(number), do: number + 1

  describe "functor laws" do
    test "Enum.map/2 with the identity function returns the same list" do
      for list <- Samples.run(&Samples.integers/0) do
        assert Enum.map(list, &Function.identity/1) == list
      end
    end

    test "two Enum.map/2 calls give the same list as one call with the two functions" do
      for list <- Samples.run(&Samples.integers/0) do
        assert list |> Enum.map(&double/1) |> Enum.map(&add_one/1) ==
                 Enum.map(list, &(&1 |> double() |> add_one()))
      end
    end

    test "Map.new/2 on the values keeps the keys and obeys both laws" do
      for map <- Samples.run(&Samples.totals/0) do
        map_values = fn map, fun -> Map.new(map, fn {key, value} -> {key, fun.(value)} end) end

        assert map_values.(map, &Function.identity/1) == map

        assert map |> map_values.(&double/1) |> map_values.(&add_one/1) ==
                 map_values.(map, &(&1 |> double() |> add_one()))

        assert Map.keys(map_values.(map, &double/1)) == Map.keys(map)
      end
    end

    test "Result.map/2 obeys both laws for ok and error results" do
      for result <- Samples.run(&Samples.result/0) do
        assert Result.map(result, &Function.identity/1) == result

        assert result |> Result.map(&double/1) |> Result.map(&add_one/1) ==
                 Result.map(result, &(&1 |> double() |> add_one()))
      end
    end

    test "Stream.map/2 gives the same values as Enum.map/2" do
      for list <- Samples.run(&Samples.integers/0) do
        assert list |> Stream.map(&double/1) |> Stream.map(&add_one/1) |> Enum.to_list() ==
                 list |> Enum.map(&double/1) |> Enum.map(&add_one/1)
      end
    end

    test "Enum.map/2 on a map returns a list, so the shape of the map is lost" do
      assert Enum.map(%{"ann" => 1}, fn {key, value} -> {key, value * 2} end) == [{"ann", 2}]
    end
  end

  defp assert_monoid(samples, combine, empty) do
    for [a, b, c] <- samples do
      assert combine.(combine.(a, b), c) == combine.(a, combine.(b, c))
      assert combine.(empty, a) == a
      assert combine.(a, empty) == a
    end
  end

  defp triples(fun), do: Samples.run(fn -> [fun.(), fun.(), fun.()] end)

  describe "monoid laws" do
    test "integers with + and 0 form a monoid" do
      assert_monoid(triples(&Samples.integer/0), &+/2, 0)
    end

    test "integers with * and 1 form a monoid" do
      assert_monoid(triples(&Samples.integer/0), &*/2, 1)
    end

    test "strings with <> and the empty string form a monoid" do
      assert_monoid(triples(&Samples.word/0), &<>/2, "")
    end

    test "lists with ++ and the empty list form a monoid" do
      assert_monoid(triples(&Samples.integers/0), &++/2, [])
    end

    test "maps with Map.merge/2 and the empty map form a monoid" do
      assert_monoid(triples(&Samples.totals/0), &Map.merge/2, %{})
    end

    test "sets with MapSet.union/2 and the empty set form a monoid" do
      sets = triples(fn -> MapSet.new(Samples.integers()) end)
      assert_monoid(sets, &MapSet.union/2, MapSet.new())
    end

    test "booleans with and and true form a monoid" do
      booleans = triples(fn -> Enum.random([true, false]) end)
      assert_monoid(booleans, &(&1 and &2), true)
    end

    test "Totals.combine/2 and Totals.empty/0 form a monoid" do
      assert_monoid(triples(&Samples.totals/0), &Totals.combine/2, Totals.empty())
    end

    test "Mean.combine/2 and Mean.empty/0 form a monoid" do
      pairs = triples(fn -> Mean.from(Samples.integer()) end)
      assert_monoid(pairs, &Mean.combine/2, Mean.empty())
    end

    test "Totals.of/1 of two joined lists equals the combined totals of each list" do
      for [monday, tuesday] <- Samples.run(fn -> [Samples.payments(), Samples.payments()] end) do
        assert Totals.of(monday ++ tuesday) ==
                 Totals.combine(Totals.of(monday), Totals.of(tuesday))
      end

      assert Totals.of([]) == Totals.empty()
    end

    test "subtraction changes its result when the grouping changes" do
      refute 10 - 4 - 3 == 10 - (4 - 3)
    end

    test "float addition changes its result when the grouping changes" do
      refute 0.1 + 0.2 + 0.3 == 0.1 + (0.2 + 0.3)
    end

    test "<> is associative but changes its result when the order changes" do
      assert ("ab" <> "cd") <> "ef" == "ab" <> "cd" <> "ef"
      refute "ab" <> "cd" == "cd" <> "ab"
    end
  end

  describe "monad laws" do
    test "left identity: bind of an ok value equals a direct call of the step" do
      for name <- ["ann", "dan", "bob", ""] do
        assert Result.bind(Result.ok(name), &Payment.customer/1) == Payment.customer(name)
      end
    end

    test "right identity: bind with Result.ok/1 returns the same result" do
      for result <- Samples.run(&Samples.result/0) do
        assert Result.bind(result, &Result.ok/1) == result
      end
    end

    test "associativity: a chain of binds gives the same result in each grouping" do
      customer = fn {name, amount} -> Result.map(Payment.customer(name), &{&1, amount}) end

      cents = fn {customer, amount} ->
        Result.map(Payment.cents(amount), &%Payment{customer: customer, cents: &1})
      end

      for line <- ["ann,1250", "ann,12.50", "dan,500", "ann;1250", "cy,7"] do
        grouped_left = line |> Payment.split() |> Result.bind(customer) |> Result.bind(cents)
        grouped_right = line |> Payment.split() |> Result.bind(&Result.bind(customer.(&1), cents))

        assert grouped_left == grouped_right
        assert grouped_left == Payment.parse(line)
      end
    end

    test "Result.all/1 on groups of results gives the same first error and the same values" do
      for results <- Samples.run(fn -> Samples.list_of(&Samples.result/0) end) do
        {left, right} = Enum.split(results, div(length(results), 2))
        answer = Result.all([Result.all(left), Result.all(right)])

        assert Result.map(answer, &Enum.concat/1) == Result.all(results)
      end
    end

    test "Enum.flat_map/2 obeys the three laws for lists" do
      pair = fn number -> [number, number * 10] end
      negate = fn number -> [-number] end

      for list <- Samples.run(&Samples.integers/0), number <- [0, 3] do
        assert Enum.flat_map([number], pair) == pair.(number)
        assert Enum.flat_map(list, &[&1]) == list

        assert list |> Enum.flat_map(pair) |> Enum.flat_map(negate) ==
                 Enum.flat_map(list, &Enum.flat_map(pair.(&1), negate))
      end
    end

    test "a for comprehension with two generators equals Enum.flat_map/2 with Enum.map/2" do
      customers = ["ann", "bob"]
      months = [1, 2]

      assert for(customer <- customers, month <- months, do: {customer, month}) ==
               Enum.flat_map(customers, fn customer ->
                 Enum.map(months, fn month -> {customer, month} end)
               end)
    end
  end
end
