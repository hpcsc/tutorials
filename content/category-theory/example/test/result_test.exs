defmodule ResultTest do
  use ExUnit.Case, async: true

  describe "map" do
    test "calls the function on the value of an ok result" do
      assert Result.map({:ok, 4}, &(&1 * 2)) == {:ok, 8}
    end

    test "returns an error result as it is and does not call the function" do
      assert Result.map({:error, :not_found}, fn _value -> flunk("the function ran") end) ==
               {:error, :not_found}
    end
  end

  describe "bind" do
    test "returns the result of the step, with no second ok tag" do
      assert Result.bind({:ok, "ann"}, &Payment.customer/1) == {:ok, "ann"}
    end

    test "returns the error of the step when the step fails" do
      assert Result.bind({:ok, "dan"}, &Payment.customer/1) ==
               {:error, {:unknown_customer, "dan"}}
    end

    test "returns an error result as it is and does not call the step" do
      assert Result.bind({:error, :no_file}, fn _value -> flunk("the step ran") end) ==
               {:error, :no_file}
    end
  end

  describe "all" do
    test "returns the values of all ok results in their order" do
      assert Result.all([{:ok, 1}, {:ok, 2}, {:ok, 3}]) == {:ok, [1, 2, 3]}
    end

    test "returns the first error and ignores the results after it" do
      assert Result.all([{:ok, 1}, {:error, :first}, {:error, :second}]) == {:error, :first}
    end

    test "returns an empty list for no results" do
      assert Result.all([]) == {:ok, []}
    end
  end

  describe "collect" do
    test "returns the values of all ok results in their order" do
      assert Result.collect([{:ok, 1}, {:ok, 2}]) == {:ok, [1, 2]}
    end

    test "returns the reasons of all errors in their order" do
      assert Result.collect([{:ok, 1}, {:error, :first}, {:error, :second}]) ==
               {:error, [:first, :second]}
    end

    test "returns an empty list for no results" do
      assert Result.collect([]) == {:ok, []}
    end
  end
end
