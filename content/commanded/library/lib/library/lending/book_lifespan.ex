defmodule Library.Lending.BookLifespan do
  @behaviour Commanded.Aggregates.AggregateLifespan

  @idle_timeout :timer.minutes(10)

  def after_event(_event), do: @idle_timeout
  def after_command(_command), do: @idle_timeout
  def after_error(error) when is_exception(error), do: {:stop, error}
  def after_error(_error), do: @idle_timeout
end
