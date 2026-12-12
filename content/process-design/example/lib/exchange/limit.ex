defmodule Exchange.Limit do
  @enforce_keys [:max, :window_ms]
  defstruct [:max, :window_ms, window: nil, count: 0]

  def new(max, window_ms), do: %__MODULE__{max: max, window_ms: window_ms}

  def check(%__MODULE__{} = limit, now_ms) do
    window = div(now_ms, limit.window_ms)
    count = if window == limit.window, do: limit.count, else: 0

    if count < limit.max do
      {:ok, %{limit | window: window, count: count + 1}}
    else
      {:error, :limit_reached}
    end
  end
end
