defmodule Notifier do
  @callback deliver(to :: String.t(), body :: String.t()) :: :ok | {:error, term()}
end

defmodule EmailNotifier do
  @behaviour Notifier

  @impl Notifier
  def deliver(to, body) do
    IO.puts("Email to #{to}: #{body}")
    :ok
  end
end

defmodule Orders do
  def confirm(notifier, address), do: notifier.deliver(address, "Your order is on its way.")
end
