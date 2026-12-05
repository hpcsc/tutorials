defmodule MyIf do
  def function_if(condition, branches) do
    if condition, do: branches[:do], else: branches[:else]
  end

  defmacro macro_if(condition, do: then_code, else: else_code) do
    quote do
      case unquote(condition) do
        value when value in [false, nil] -> unquote(else_code)
        _ -> unquote(then_code)
      end
    end
  end
end
