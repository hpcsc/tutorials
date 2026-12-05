defmodule Bank do
  def transfer(accounts, from, to, amount) do
    with {:ok, from_balance} <- Map.fetch(accounts, from),
         {:ok, to_balance} <- Map.fetch(accounts, to),
         :ok <- check_funds(from_balance, amount) do
      {:ok, %{accounts | from => from_balance - amount, to => to_balance + amount}}
    else
      :error -> {:error, :unknown_account}
      {:error, :insufficient_funds} = error -> error
    end
  end

  defp check_funds(balance, amount) when balance >= amount, do: :ok
  defp check_funds(_balance, _amount), do: {:error, :insufficient_funds}
end
