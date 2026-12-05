defmodule Debug do
  defmacro show(expression) do
    source = Macro.to_string(expression)

    quote do
      result = unquote(expression)
      IO.puts("#{unquote(source)} = #{inspect(result)}")
      result
    end
  end
end
