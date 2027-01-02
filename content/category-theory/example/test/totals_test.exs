defmodule TotalsTest do
  use ExUnit.Case, async: true

  @lines ["ann,1250", "bob,300", "ann,450", "cy,75", "bob,1200", "ann,100"]

  describe "of" do
    test "adds the cents of each customer" do
      payments = for line <- @lines, do: line |> Payment.parse() |> elem(1)

      assert Totals.of(payments) == %{"ann" => 1800, "bob" => 1500, "cy" => 75}
    end

    test "gives the same totals for each chunk size" do
      for payments <- Samples.run(&Samples.payments/0), size <- 1..7 do
        assert Totals.of(payments, size) == Totals.of(payments)
      end
    end

    test "gives other totals for another chunk size when the amounts are floats" do
      payments =
        for euros <- [12.1, 3.2, 4.3, 0.1], do: %Payment{customer: "ann", cents: euros}

      refute Totals.of(payments, 1) == Totals.of(payments, 2)
    end

    test "returns the empty value for no payments" do
      assert Totals.of([], 3) == %{}
    end
  end

  describe "Payments.totals" do
    test "returns the totals of good lines" do
      assert Payments.totals(@lines, 2) == {:ok, %{"ann" => 1800, "bob" => 1500, "cy" => 75}}
    end

    test "returns an error where a filter of the ok results gives a total without the bad lines" do
      lines = ["ann,1250", "dan,300", "ann,4.50"]
      results = Enum.map(lines, &Payment.parse/1)

      assert Totals.of(for {:ok, payment} <- results, do: payment) == %{"ann" => 1250}
      assert Payments.totals(lines, 2) == {:error, {:unknown_customer, "dan"}}
    end

    test "returns the error of the first bad line" do
      lines = ["ann,1250", "dan,300", "ann,4.50"]

      assert Payments.totals(lines, 2) == {:error, {:unknown_customer, "dan"}}
    end

    test "returns empty totals for no lines" do
      assert Payments.totals([], 2) == {:ok, %{}}
    end
  end
end
