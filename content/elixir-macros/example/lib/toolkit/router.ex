defmodule Toolkit.Router do
  defmacro __using__(_opts) do
    quote do
      import Toolkit.Router, only: [route: 2]
      Module.register_attribute(__MODULE__, :routes, accumulate: true)
      @before_compile Toolkit.Router
    end
  end

  defmacro route(command, to: aggregate) do
    quote do
      @routes {unquote(command), unquote(aggregate)}
    end
  end

  defmacro __before_compile__(env) do
    routes = env.module |> Module.get_attribute(:routes) |> Enum.reverse()
    commands = Enum.map(routes, fn {command, _aggregate} -> command end)

    case commands -- Enum.uniq(commands) do
      [] -> :ok
      [command | _] -> raise ArgumentError, "#{inspect(command)} has more than one route"
    end

    clauses =
      for {command, aggregate} <- routes do
        quote do
          def dispatch(%unquote(command){} = command, state) do
            unquote(aggregate).execute(state, command)
          end
        end
      end

    quote do
      def __routes__, do: unquote(routes)

      unquote_splicing(clauses)

      def dispatch(_command, _state), do: {:error, :unregistered_command}
    end
  end
end
