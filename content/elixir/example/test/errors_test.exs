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
      %{accounts: %{"ann" => 100, "bo" => 0}}
    end

    test "all steps match", %{accounts: accounts} do
      assert Bank.transfer(accounts, "ann", "bo", 30) == {:ok, %{"ann" => 70, "bo" => 30}}
    end

    test "an unknown account stops the chain at Map.fetch/2", %{accounts: accounts} do
      assert Bank.transfer(accounts, "ann", "cy", 30) == {:error, :unknown_account}
    end

    test "a low balance stops the chain at check_funds/2", %{accounts: accounts} do
      assert Bank.transfer(accounts, "bo", "ann", 30) == {:error, :insufficient_funds}
    end
  end

  describe "a transfer to the same account" do
    test "adds the amount, because the last value of the key wins" do
      assert Bank.transfer(%{"ann" => 100, "bo" => 0}, "ann", "ann", 30) ==
               {:ok, %{"ann" => 130, "bo" => 0}}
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
