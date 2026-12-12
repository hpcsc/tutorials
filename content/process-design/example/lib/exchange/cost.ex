defmodule Exchange.Cost do
  alias Exchange.{Offer, OfferServer}

  def nanoseconds_per_call(fun, count) do
    fun.()
    {microseconds, :ok} = :timer.tc(fn -> repeat(fun, count) end)
    microseconds * 1_000 / count
  end

  defp repeat(_fun, 0), do: :ok

  defp repeat(fun, count) do
    fun.()
    repeat(fun, count - 1)
  end

  def measure(count \\ 200_000) do
    offer = Offer.new({"EUR", "USD"}, 10_000, 10_850, 0)
    {:ok, server} = OfferServer.start_link(offer)
    {:ok, agent} = Agent.start_link(fn -> offer end)
    table = :ets.new(:offers, [:set, :public, read_concurrency: true])
    :ets.insert(table, {:offer, offer})
    :persistent_term.put({__MODULE__, :offer}, offer)
    counter = :atomics.new(1, [])
    {:ok, list_server} = Agent.start_link(fn -> Enum.to_list(1..10_000) end)

    rows = [
      {:function, "Offer.total(offer)", fn -> Offer.total(offer) end, count},
      {:call, "OfferServer.total(server)", fn -> OfferServer.total(server) end, count},
      {:agent, "Agent.get(agent, & &1)", fn -> Agent.get(agent, & &1) end, count},
      {:ets, ":ets.lookup(table, :offer)", fn -> :ets.lookup(table, :offer) end, count},
      {:persistent_term, ":persistent_term.get(key)",
       fn -> :persistent_term.get({__MODULE__, :offer}) end, count},
      {:atomics, ":atomics.add_get(counter, 1, 1)", fn -> :atomics.add_get(counter, 1, 1) end,
       count},
      {:call_list, "Agent.get(list_agent, & &1), a list of 10,000 integers",
       fn -> Agent.get(list_server, & &1) end, div(count, 40)}
    ]

    result =
      for {id, code, fun, calls} <- rows do
        %{id: id, code: code, ns: nanoseconds_per_call(fun, calls)}
      end

    :persistent_term.erase({__MODULE__, :offer})
    Enum.each([server, agent, list_server], &GenServer.stop/1)
    :ets.delete(table)
    result
  end
end
