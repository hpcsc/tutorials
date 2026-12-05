defmodule Stamp do
  @compiled_at DateTime.utc_now()

  def compiled_at, do: @compiled_at

  def now(at \\ DateTime.utc_now()), do: at
end
