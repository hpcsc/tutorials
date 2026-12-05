defmodule Defaults do
  def greet(name, greeting \\ "Hello")
  def greet(nil, greeting), do: "#{greeting}!"
  def greet(name, greeting), do: "#{greeting}, #{name}!"
end
