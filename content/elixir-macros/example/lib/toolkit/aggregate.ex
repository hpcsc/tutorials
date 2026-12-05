defmodule Toolkit.Aggregate do
  @callback init() :: struct()
  @callback execute(state :: struct(), command :: struct()) :: struct() | {:error, atom()}
  @callback apply(state :: struct(), event :: struct()) :: struct()

  defmacro __using__(_opts) do
    quote do
      @behaviour Toolkit.Aggregate

      @impl Toolkit.Aggregate
      def init, do: struct(__MODULE__)

      defoverridable init: 0
    end
  end
end
