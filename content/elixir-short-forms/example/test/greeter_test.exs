defmodule GreeterTest do
  use ExUnit.Case, async: true

  test "the long form returns the same greetings as the short form" do
    for name <- ["Ann", ""] do
      assert LongGreeter.greet(name) == Greeter.greet(name)
    end
  end

  test "the long form compiles to the same Erlang code as the short form" do
    assert erlang_code(LongGreeter, :greet, 1) == erlang_code(Greeter, :greet, 1)
  end

  defp erlang_code(module, name, arity) do
    {:ok, {_, [debug_info: {:debug_info_v1, backend, data}]}} =
      :beam_lib.chunks(:code.which(module), [:debug_info])

    {:ok, forms} = backend.debug_info(:erlang_v1, module, data, [])
    function = Enum.find(forms, &match?({:function, _, ^name, ^arity, _}, &1))

    :erl_parse.map_anno(fn _ -> 0 end, function)
  end
end
