defmodule Lending.Hours do
  Module.register_attribute(__MODULE__, :open, accumulate: true)

  @open :monday
  @open :tuesday

  def open_days, do: @open
end
