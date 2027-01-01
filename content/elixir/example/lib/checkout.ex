defmodule Checkout do
  def pay(balances, customer, cents) do
    with {:ok, balance} <- Map.fetch(balances, customer),
         :ok <- check_balance(balance, cents) do
      {:ok, %{balances | customer => balance - cents}}
    else
      :error -> {:error, :unknown_customer}
      {:error, :insufficient_funds} = error -> error
    end
  end

  defp check_balance(balance, cents) when balance >= cents, do: :ok
  defp check_balance(_balance, _cents), do: {:error, :insufficient_funds}
end
