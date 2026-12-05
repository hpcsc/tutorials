defmodule Greeter do
  def greet(name) do
    if name == "" do
      "Hello!"
    else
      "Hello, " <> name <> "!"
    end
  end
end
