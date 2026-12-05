defmodule Greeter do
  def hello(name, greeting \\ "Hello"), do: "#{greeting}, #{name}!"
end
