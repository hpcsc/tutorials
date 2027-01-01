defmodule LongPriceList do
  def parse(text), do: parse(text, "AUD")

  def parse(text, currency) when currency in ["AUD", "USD"] do
    Enum.map(
      String.split(text, "\n", [{:trim, true}]),
      fn line -> parse_line(line, currency) end
    )
  end

  defp parse_line(line, currency) do
    case String.split(line, ",") do
      [name, price] ->
        {:ok, %{:name => name, :price => Kernel.<>(price, Kernel.<>(" ", currency))}}

      _ ->
        {:error, line}
    end
  end
end
