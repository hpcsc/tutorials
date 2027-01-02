defmodule DataTest do
  use ExUnit.Case, async: true

  import ExUnit.CaptureIO

  defp warnings(source) do
    {_result, diagnostics} = Code.with_diagnostics(fn -> Code.compile_string(source) end)
    Enum.map(diagnostics, & &1.message)
  end

  describe "an item as a tuple" do
    test "a third value does not match the pattern of the total" do
      cart = Cart.add([], {"tea", 450, 2})

      assert cart == [{"tea", 450, 2}]
      assert_raise FunctionClauseError, fn -> Cart.total(cart) end
    end
  end

  describe "structs" do
    test "a struct has defaults and is a map" do
      tea = %Item{name: "tea", cents: 450}

      assert tea.quantity == 1
      assert is_map(tea)
      assert tea.__struct__ == Item
    end

    test "an update returns a new struct and leaves the old one" do
      tea = %Item{name: "tea", cents: 450}
      two = Item.change_quantity(tea, 2)

      assert {tea.quantity, two.quantity} == {1, 2}
    end

    test "an unknown key does not compile" do
      error =
        assert_raise KeyError, fn -> Code.eval_string(~s(%Item{nmae: "tea", cents: 450})) end

      assert Exception.message(error) =~ "key :nmae not found"
    end

    test "a missing enforced key raises" do
      error = assert_raise ArgumentError, fn -> Code.eval_string(~s(%Item{name: "tea"})) end

      assert Exception.message(error) =~
               "the following keys must also be given when building struct Item: [:cents]"
    end

    test "the compiler checks the keys of an update when the pattern gives the type" do
      [message] =
        warnings("""
        defmodule TypoItem do
          def change_quantity(%Item{} = item, quantity), do: %{item | quantiy: quantity}
        end
        """)

      assert message =~ "expected a map with key :quantiy in map update syntax"
    end
  end

  describe "protocols" do
    test "Elixir selects the implementation from the type of the data" do
      cart = [%Item{name: "tea", cents: 450, quantity: 2}, %GiftCard{value: 2_000}]

      assert Enum.sum_by(cart, &Price.cents/1) == 2_900
    end

    test "a type without an implementation raises when the program runs" do
      assert_raise Protocol.UndefinedError, fn -> Price.cents(Enum.random([%{cents: 2}])) end
    end

    test "Mix consolidates the protocol" do
      assert Protocol.consolidated?(Price)
    end
  end

  describe "behaviours" do
    test "the caller gives the module as a value" do
      output =
        capture_io(fn ->
          assert Orders.confirm(EmailNotifier, "ann@example.com") == :ok
        end)

      assert output == "Email to ann@example.com: Your order is on its way.\n"
    end
  end

  describe "types" do
    test "the compiler finds a type error with no annotations" do
      [message] =
        warnings("""
        defmodule Labels do
          def label(count) when is_integer(count), do: String.upcase(count)
        end
        """)

      assert message =~ "incompatible types given to String.upcase/1"
    end

    test "the compiler finds a call that no clause accepts" do
      [message] =
        warnings("""
        defmodule Drones do
          def price, do: Delivery.price({:drone, 200})
        end
        """)

      assert message =~ "incompatible types given to Delivery.price/1"
    end

    test "the compiler warns about < on structs when it knows the type" do
      [message] =
        warnings("""
        defmodule Dates do
          def earlier?(%Date{} = a, %Date{} = b), do: a < b
        end
        """)

      assert message =~ "comparison with structs found"
    end
  end
end
