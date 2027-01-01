defmodule Clause do
  def first_match(value, expected) do
    case value do
      [head | _tail] -> {1, head}
      %{name: name} -> {2, name}
      "GET " <> path -> {3, path}
      {:ok, result} -> {4, result}
      ^expected -> {5, :no_new_name}
      <<size::8, _rest::binary>> -> {6, size}
      _ -> {7, :no_new_name}
    end
  end
end
