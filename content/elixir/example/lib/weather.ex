defmodule Weather do
  def describe(temperature) do
    cond do
      temperature < 0 -> :freezing
      temperature < 20 -> :cold
      true -> :warm
    end
  end
end
