defmodule Settings do
  def port_or_default(config) do
    case Map.fetch(config, :port) do
      {:ok, port} when is_integer(port) -> port
      _ -> 4000
    end
  end

  def port!(%{port: port}) when is_integer(port), do: port
end
