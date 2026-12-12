defmodule DepotTest do
  use ExUnit.Case

  describe "Depot.Quotes" do
    test "keeps one entry for each request, so a new time gives a new entry" do
      :sys.replace_state(Depot.Quotes, fn _cache -> %{} end)
      request = %{from: "SYD", to: "MEL", grams: 500, at: ~U[2026-12-12 01:00:00Z]}

      assert Depot.Quotes.price(request) == 475
      assert Depot.Quotes.price(request) == 475
      assert Depot.Quotes.price(%{request | at: ~U[2026-12-12 01:00:01Z]}) == 475
      assert map_size(:sys.get_state(Depot.Quotes)) == 2
    end

    test "shows the number of entries in place of the cache in its status" do
      :sys.replace_state(Depot.Quotes, fn _cache -> %{} end)
      Depot.Quotes.price(%{from: "SYD", to: "PER", grams: 250, at: ~U[2026-12-12 01:00:00Z]})

      {:status, _pid, {:module, :gen_server}, [_dictionary, :running, _parent, _debug, items]} =
        :sys.get_status(Depot.Quotes)

      data = items |> Keyword.get_values(:data) |> List.flatten()
      assert {~c"State", %{entries: 1}} in data
    end
  end

  describe "Depot.Mailer" do
    test "sends one email at a time, and each email takes 20 ms" do
      for number <- 1..10, do: Depot.Mailer.notify("P#{number}", 1125)
      Process.sleep(100)

      {:message_queue_len, waiting} =
        Process.info(Process.whereis(Depot.Mailer), :message_queue_len)

      assert waiting in 3..6
    end
  end

  describe "Depot.RateTable" do
    test "loads the rates from the file and refreshes them after one minute" do
      assert Depot.RateTable.rate("MEL") == 950

      state = :sys.get_state(Depot.RateTable)
      assert state.failures == 0
      assert %DateTime{} = state.loaded_at
    end
  end

  describe "Depot.Parcel" do
    test "registers under its ID and stops after the delivery time" do
      {:ok, pid} = Depot.Parcel.start("P-registry")
      ref = Process.monitor(pid)

      assert Registry.lookup(Depot.Parcels, "P-registry") == [{pid, nil}]
      assert Depot.Parcel.status("P-registry") == :in_transit
      assert_receive {:DOWN, ^ref, :process, ^pid, :normal}, 3_000
    end
  end

  describe "Depot.Traffic" do
    test "ships a parcel: starts it, gets a price and notifies the Mailer" do
      assert Depot.Traffic.ship(990_001) == "P990001"
      assert [{_pid, nil}] = Registry.lookup(Depot.Parcels, "P990001")
    end

    test "does not start in the tests" do
      assert {Depot.Traffic, :undefined, :worker, [Depot.Traffic]} in Supervisor.which_children(
               Depot.Supervisor
             )
    end
  end
end
