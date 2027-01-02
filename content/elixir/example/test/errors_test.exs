defmodule ErrorsTest do
  use ExUnit.Case, async: true

  describe "tagged tuples" do
    test "the function without ! returns a tuple" do
      assert File.read("missing.txt") == {:error, :enoent}
    end

    test "the function with ! raises" do
      error = assert_raise File.Error, fn -> File.read!("missing.txt") end

      assert Exception.message(error) ==
               ~s(could not read file "missing.txt": no such file or directory)
    end
  end

  describe "with" do
    setup do
      %{balances: %{"ann" => 1_000, "bo" => 0}}
    end

    test "all steps match", %{balances: balances} do
      assert Checkout.pay(balances, "ann", 450) == {:ok, %{"ann" => 550, "bo" => 0}}
    end

    test "a match with = raises for an unknown customer", %{balances: balances} do
      error = assert_raise MatchError, fn -> {:ok, _balance} = Map.fetch(balances, "cy") end

      assert Exception.message(error) == "no match of right hand side value:\n\n    :error\n"
    end

    test "an unknown customer stops the chain at Map.fetch/2", %{balances: balances} do
      assert Checkout.pay(balances, "cy", 450) == {:error, :unknown_customer}
    end

    test "a low balance stops the chain at check_balance/2", %{balances: balances} do
      assert Checkout.pay(balances, "bo", 450) == {:error, :insufficient_funds}
    end
  end

  describe "exceptions" do
    test "rescue gets the exception struct" do
      result =
        try do
          String.to_integer("abc")
        rescue
          error in ArgumentError -> {:error, Exception.message(error)}
        end

      assert result ==
               {:error,
                "errors were found at the given arguments:\n\n  * 1st argument: not a textual representation of an integer\n"}
    end
  end

  describe "let it crash" do
    test "the defensive version hides a broken configuration" do
      assert Settings.port_or_default(%{prot: 8080}) == 4000
    end

    test "the assertive version raises with the value" do
      config = Map.new([{:prot, 8080}])
      error = assert_raise FunctionClauseError, fn -> Settings.port!(config) end

      assert Exception.message(error) =~ "no function clause matching in Settings.port!/1"
      assert Settings.port!(%{port: 8080}) == 8080
    end
  end
end
