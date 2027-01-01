defmodule Studio.Gateway do
  import Ecto.Query, only: [where: 3]

  alias Studio.Gateway.{Call, Charge, Refund}
  alias Studio.Repo

  def charge(card, amount_cents, idempotency_key) do
    Repo.insert!(%Call{card: card, idempotency_key: idempotency_key})

    case respond(card, count_calls(idempotency_key)) do
      :charge -> {:ok, create_charge(card, amount_cents, idempotency_key)}
      error -> error
    end
  end

  def refund(charge_id, idempotency_key) do
    Repo.insert!(%Refund{charge_id: charge_id, idempotency_key: idempotency_key},
      on_conflict: :nothing,
      conflict_target: :idempotency_key
    )

    {:ok, "re_#{Repo.get_by!(Refund, idempotency_key: idempotency_key).id}"}
  end

  defp respond("card_declined", _calls), do: {:error, :declined}
  defp respond("card_flaky", calls) when calls <= 2, do: {:error, :timeout}
  defp respond("card_busy", 1), do: {:error, {:rate_limited, 30}}
  defp respond(_card, _calls), do: :charge

  defp count_calls(nil), do: 1

  defp count_calls(key) do
    Call
    |> where([c], c.idempotency_key == ^key)
    |> Repo.aggregate(:count)
  end

  defp create_charge(card, amount_cents, nil) do
    charge = Repo.insert!(%Charge{card: card, amount_cents: amount_cents})
    "ch_#{charge.id}"
  end

  defp create_charge(card, amount_cents, key) do
    Repo.insert!(%Charge{card: card, amount_cents: amount_cents, idempotency_key: key},
      on_conflict: :nothing,
      conflict_target: :idempotency_key
    )

    "ch_#{Repo.get_by!(Charge, idempotency_key: key).id}"
  end
end
