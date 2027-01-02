defmodule Exchange do
  alias Exchange.{AuditLog, LimitTable, Money, RateTable}

  def convert(user, pair, cents) do
    with :ok <- LimitTable.check(user),
         {:ok, rate} <- RateTable.fetch(pair) do
      converted = Money.convert(cents, rate)
      AuditLog.add_and_wait({user, pair, cents, converted})
      {:ok, converted}
    end
  end
end
