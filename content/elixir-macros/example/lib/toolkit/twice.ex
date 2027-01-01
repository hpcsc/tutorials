defmodule Toolkit.Twice do
  defmacro twice(code) do
    quote do
      unquote(code)
      unquote(code)
    end
  end
end
