defmodule Exchange do
  alias Exchange.{LimitTable, Money, RateTable}

  def convert(user, pair, cents) do
    with :ok <- LimitTable.check(user),
         {:ok, rate} <- RateTable.fetch(pair) do
      {:ok, Money.convert(cents, rate)}
    end
  end
end
