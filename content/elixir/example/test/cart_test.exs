defmodule CartTest do
  use ExUnit.Case

  test "the total is the sum of the prices" do
    cart = Cart.add([{"tea", 450}], {"milk", 200})

    assert Cart.total(cart) == 650
  end
end
