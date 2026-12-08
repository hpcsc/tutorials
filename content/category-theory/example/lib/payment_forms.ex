defmodule PaymentForms do
  def nested_case(line) do
    case Payment.split(line) do
      {:ok, {name, amount}} ->
        case Payment.customer(name) do
          {:ok, customer} ->
            case Payment.cents(amount) do
              {:ok, cents} -> {:ok, %Payment{customer: customer, cents: cents}}
              {:error, reason} -> {:error, reason}
            end

          {:error, reason} ->
            {:error, reason}
        end

      {:error, reason} ->
        {:error, reason}
    end
  end

  def bind_pipe(line) do
    line
    |> Payment.split()
    |> Result.bind(fn {name, amount} ->
      name
      |> Payment.customer()
      |> Result.bind(fn customer ->
        amount
        |> Payment.cents()
        |> Result.map(fn cents -> %Payment{customer: customer, cents: cents} end)
      end)
    end)
  end

  def grouped(line) do
    with {:ok, {customer, amount}} <- customer_and_amount(line),
         {:ok, cents} <- Payment.cents(amount) do
      {:ok, %Payment{customer: customer, cents: cents}}
    end
  end

  def customer_and_amount(line) do
    with {:ok, {name, amount}} <- Payment.split(line),
         {:ok, customer} <- Payment.customer(name) do
      {:ok, {customer, amount}}
    end
  end

  def check(line) do
    case Payment.split(line) do
      {:ok, {name, amount}} ->
        [Payment.customer(name), Payment.cents(amount)]
        |> Result.collect()
        |> Result.map(fn [customer, cents] -> %Payment{customer: customer, cents: cents} end)

      {:error, reason} ->
        {:error, [reason]}
    end
  end
end
