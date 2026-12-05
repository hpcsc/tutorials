defprotocol Shape do
  @doc "Returns the area."
  def area(shape)
end

defmodule Circle do
  defstruct [:radius]
end

defmodule Square do
  defstruct [:side]
end

defimpl Shape, for: Circle do
  def area(%Circle{radius: r}), do: Float.round(:math.pi() * r * r, 2)
end

defimpl Shape, for: Square do
  def area(%Square{side: s}), do: s * s
end
