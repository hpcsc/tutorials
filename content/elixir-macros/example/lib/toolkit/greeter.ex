defmodule Toolkit.Greeter do
  defmacro __using__(_opts) do
    quote do
      def hello, do: "Hello"
    end
  end
end
