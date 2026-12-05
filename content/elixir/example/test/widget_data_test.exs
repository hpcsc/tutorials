defmodule WidgetDataTest do
  use ExUnit.Case, async: true

  @app_js Path.expand("../../app.js", __DIR__)

  defp constant(name) do
    source = File.read!(@app_js)
    [_, body] = Regex.run(~r/const #{name} = (\[.*?\]|\{.*?\});\n/s, source)
    body
  end

  defp eval_js(body) do
    {value, _binding} =
      body
      |> String.replace("null", "nil")
      |> then(&Regex.replace(~r/'([^']*)'/, &1, "~S'\\1'"))
      |> Code.eval_string()

    value
  end

  test "the comparison table of the widget matches Elixir" do
    values = [1, 1.0, :a, "a", {1}, [1], %{}, nil, ~D[2026-02-01], ~D[2025-12-31]]

    expected =
      for left <- values do
        for right <- values, do: [left == right, left === right, left < right]
      end

    assert eval_js(constant("CMP_RESULTS")) == expected
  end

  test "the match table of the widget matches Elixir" do
    values = eval_js(constant("MATCH_VALUES"))

    for [pattern, row] <- eval_js(constant("MATCH_RESULTS")),
        {value, result} <- Enum.zip(values, row) do
      outcome =
        try do
          {_, binding} = Code.eval_string("#{pattern} = #{value}", expected: :ok)

          names =
            binding |> Keyword.delete(:expected) |> Keyword.keys() |> Enum.map(&Atom.to_string/1)

          names
          |> Enum.sort_by(&elem(:binary.match(pattern, &1), 0))
          |> Enum.map_join(", ", &"#{&1} = #{inspect(binding[String.to_existing_atom(&1)])}")
        rescue
          MatchError -> nil
        end

      assert outcome == result, "#{pattern} = #{value}"
    end
  end

  test "the results of Bank.transfer/4 in the widget match the module" do
    accounts = %{"ann" => 100, "bo" => 0}
    source = File.read!(@app_js)

    for [_, from, to, amount, result] <- Regex.scan(~r/'(\w+) (\w+) (\d+)': '([^']+)'/, source) do
      assert inspect(Bank.transfer(accounts, from, to, String.to_integer(amount))) == result
    end
  end

  test "a transfer to the same account adds the amount" do
    assert Bank.transfer(%{"ann" => 100, "bo" => 0}, "ann", "ann", 30) ==
             {:ok, %{"ann" => 130, "bo" => 0}}
  end

  test "the pattern 0 does not match the float 0.0" do
    assert_raise FunctionClauseError, fn -> Sign.describe(Enum.random([0.0])) end
  end
end
