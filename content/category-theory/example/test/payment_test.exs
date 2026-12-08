defmodule PaymentTest do
  use ExUnit.Case, async: true

  @lines [
    "ann,1250",
    " bob , 300 ",
    "ann,12.50",
    "bob,0",
    "bob,-5",
    "dan,500",
    "ann;1250",
    "a,b,c",
    "dan,abc",
    ""
  ]

  describe "parse" do
    test "reads the customer and the cents of a good line" do
      assert Payment.parse("ann,1250") == {:ok, %Payment{customer: "ann", cents: 1250}}
    end

    test "trims the spaces around each field" do
      assert Payment.parse(" bob , 300 ") == {:ok, %Payment{customer: "bob", cents: 300}}
    end

    test "refuses cents that are not a positive whole number" do
      assert Payment.parse("ann,12.50") == {:error, {:bad_cents, "12.50"}}
      assert Payment.parse("bob,0") == {:error, {:bad_cents, "0"}}
    end

    test "refuses a customer that it does not know" do
      assert Payment.parse("dan,500") == {:error, {:unknown_customer, "dan"}}
    end

    test "refuses a line that does not have two fields" do
      assert Payment.parse("ann;1250") == {:error, {:field_count, 1}}
      assert Payment.parse("a,b,c") == {:error, {:field_count, 3}}
    end

    test "returns the error of the first step that fails" do
      assert Payment.parse("dan,abc") == {:error, {:unknown_customer, "dan"}}
    end
  end

  describe "the other forms of parse" do
    test "nested case gives the same result as with for each line" do
      for line <- @lines, do: assert(PaymentForms.nested_case(line) == Payment.parse(line))
    end

    test "a with that calls a group of steps gives the same result as one with" do
      for line <- @lines, do: assert(PaymentForms.grouped(line) == Payment.parse(line))
    end

    test "Result.bind/2 gives the same result as with for each line" do
      for line <- @lines, do: assert(PaymentForms.bind_pipe(line) == Payment.parse(line))
    end
  end

  describe "check" do
    test "returns the payment of a good line" do
      assert PaymentForms.check("ann,1250") == {:ok, %Payment{customer: "ann", cents: 1250}}
    end

    test "returns the errors of both independent steps" do
      assert PaymentForms.check("dan,abc") ==
               {:error, [{:unknown_customer, "dan"}, {:bad_cents, "abc"}]}
    end

    test "returns the error of the split in a list, because no other step can run" do
      assert PaymentForms.check("ann;1250") == {:error, [{:field_count, 1}]}
    end

    test "gives the same payment as parse for each good line" do
      for line <- ["ann,1250", " bob , 300 ", "cy,7"] do
        assert PaymentForms.check(line) == Payment.parse(line)
      end
    end
  end
end
