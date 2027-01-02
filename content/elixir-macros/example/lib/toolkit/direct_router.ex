defmodule Toolkit.DirectRouter do
  defmacro __using__(_opts) do
    quote do
      import Toolkit.DirectRouter, only: [route: 2]

      def dispatch(_command, _state), do: {:error, :unregistered_command}
    end
  end

  defmacro route(command, to: aggregate) do
    quote do
      def dispatch(%unquote(command){} = command, state) do
        unquote(aggregate).execute(state, command)
      end
    end
  end
end
