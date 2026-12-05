defmodule Geometry do
  @moduledoc "Areas of simple shapes."

  @doc "Returns the area of a shape."
  def area({:rectangle, width, height}), do: width * height
  def area({:square, side}), do: area({:rectangle, side, side})
  def area({:circle, radius}), do: round_to_cents(:math.pi() * radius * radius)

  defp round_to_cents(number), do: Float.round(number, 2)
end
