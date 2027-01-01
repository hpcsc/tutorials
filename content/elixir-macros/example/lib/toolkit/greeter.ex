defmodule Toolkit.Greeter do
  defmacro __using__(opts) do
    text = Keyword.get(opts, :text, "Hello")

    quote do
      def hello, do: unquote(text)

      defoverridable hello: 0
    end
  end
end
