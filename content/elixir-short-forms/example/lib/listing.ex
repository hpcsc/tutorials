defmodule Listing do
  def join(items, options \\ []) do
    options = Keyword.validate!(options, separator: ", ", limit: nil)

    items
    |> Enum.take(options[:limit] || length(items))
    |> Enum.join(options[:separator])
  end
end
