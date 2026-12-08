defmodule Payment do
  @enforce_keys [:customer, :cents]
  defstruct [:customer, :cents]

  @customers ["ann", "bob", "cy"]

  def parse(line) do
    with {:ok, {name, amount}} <- split(line),
         {:ok, customer} <- customer(name),
         {:ok, cents} <- cents(amount) do
      {:ok, %Payment{customer: customer, cents: cents}}
    end
  end

  def split(line) do
    case String.split(line, ",") do
      [name, amount] -> {:ok, {String.trim(name), String.trim(amount)}}
      fields -> {:error, {:field_count, length(fields)}}
    end
  end

  def customer(name) when name in @customers, do: {:ok, name}
  def customer(name), do: {:error, {:unknown_customer, name}}

  def cents(text) do
    case Integer.parse(text) do
      {cents, ""} when cents > 0 -> {:ok, cents}
      _other -> {:error, {:bad_cents, text}}
    end
  end
end
