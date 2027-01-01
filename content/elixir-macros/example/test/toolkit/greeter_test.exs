defmodule Toolkit.GreeterTest do
  use ExUnit.Case, async: true

  test "use Toolkit.Greeter gives the module the function hello/0" do
    assert Lending.Desk.hello() == "Hello"
    assert Lending.Desk.__info__(:functions) == [hello: 0]
  end
end
