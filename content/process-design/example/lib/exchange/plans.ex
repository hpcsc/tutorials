defmodule Exchange.Plans do
  def limit(user) do
    Process.sleep(Application.get_env(:exchange, :plan_read_ms, 5))
    if String.starts_with?(user, "pro-"), do: 1_000, else: 100
  end
end
