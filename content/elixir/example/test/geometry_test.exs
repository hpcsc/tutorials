defmodule GeometryTest do
  use ExUnit.Case, async: true

  describe "area" do
    test "multiplies the width and the height of a rectangle" do
      assert Geometry.area({:rectangle, 2, 3}) == 6
    end

    test "raises for a shape that it does not know" do
      for shape <- [{:hexagon, 1}, {:circle}] do
        assert_raise FunctionClauseError, fn -> Geometry.area(shape) end
      end
    end
  end
end
