defmodule Toolkit.Debug do
  defmacro show(expression) do
    code = Macro.to_string(expression)

    quote do
      value = unquote(expression)
      IO.puts(unquote(code) <> " = " <> inspect(value))
      value
    end
  end
end
