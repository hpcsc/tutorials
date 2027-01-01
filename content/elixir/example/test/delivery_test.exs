defmodule DeliveryTest do
  use ExUnit.Case, async: true

  describe "price" do
    test "adds 200 cents for each full kilogram of a parcel" do
      assert Delivery.price({:parcel, 2_500}) == 900
    end

    test "raises for a delivery that it does not know" do
      for delivery <- [{:drone, 200}, :balloon] do
        assert_raise FunctionClauseError, fn -> Delivery.price(delivery) end
      end
    end
  end
end
