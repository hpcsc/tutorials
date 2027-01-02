defmodule ConvertWithoutLog do
  alias Exchange.{LimitTable, Money, RateTable}

  def convert(user, pair, cents) do
    with :ok <- LimitTable.check(user),
         {:ok, rate} <- RateTable.fetch(pair) do
      {:ok, Money.convert(cents, rate)}
    end
  end
end

defmodule ConvertTest do
  use ExUnit.Case, async: false

  alias Exchange.AuditLog

  defp user, do: "pro-convert-#{System.unique_integer([:positive])}"

  describe "convert" do
    test "gives the same amount with and without the log" do
      assert ConvertWithoutLog.convert(user(), {"EUR", "USD"}, 10_000) == {:ok, 10_850}
      assert Exchange.convert(user(), {"EUR", "USD"}, 10_000) == {:ok, 10_850}
    end

    test "writes one entry to the log before it returns" do
      before = AuditLog.count()
      {:ok, _converted} = Exchange.convert(user(), {"EUR", "USD"}, 10_000)

      assert AuditLog.count() == before + 1
    end

    test "writes no entry for a pair that has no rate" do
      before = AuditLog.count()
      {:error, :unknown_pair} = Exchange.convert(user(), {"EUR", "XXX"}, 10_000)

      assert AuditLog.count() == before
    end
  end
end
