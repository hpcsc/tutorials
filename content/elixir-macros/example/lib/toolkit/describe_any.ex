defimpl Toolkit.Describe, for: Any do
  def describe(event), do: inspect(event)
end
