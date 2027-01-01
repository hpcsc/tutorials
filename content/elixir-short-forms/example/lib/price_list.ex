defmodule PriceList do
  @currencies ~w(AUD USD)

  def parse(text, currency \\ "AUD") when currency in @currencies do
    text
    |> String.split("\n", trim: true)
    |> Enum.map(&parse_line(&1, currency))
  end

  defp parse_line(line, currency) do
    case String.split(line, ",") do
      [name, price] -> {:ok, %{name: name, price: price <> " " <> currency}}
      _ -> {:error, line}
    end
  end
end
