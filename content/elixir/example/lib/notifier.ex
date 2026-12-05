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

defmodule Alerts do
  def send_alert(notifier, user), do: notifier.deliver(user.email, "Your plan changed.")
end
