defmodule Exchange.Offer do
  alias Exchange.Money

  @enforce_keys [:pair, :cents, :rate, :expires_at]
  defstruct @enforce_keys

  def new(pair, cents, rate, now_ms) do
    %__MODULE__{pair: pair, cents: cents, rate: rate, expires_at: now_ms + 30_000}
  end

  def total(%__MODULE__{} = offer), do: Money.convert(offer.cents, offer.rate)

  def expired?(%__MODULE__{} = offer, now_ms), do: now_ms >= offer.expires_at
end
