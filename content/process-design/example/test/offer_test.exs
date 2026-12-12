defmodule OfferTest do
  use ExUnit.Case, async: true

  alias Exchange.{Offer, OfferServer}

  describe "offer as a struct and as a process" do
    test "the struct and the process give the same total" do
      offer = Offer.new({"EUR", "USD"}, 10_000, 10_850, 0)
      server = start_supervised!({OfferServer, offer})

      assert Offer.total(offer) == OfferServer.total(server)
      assert OfferServer.expired?(server, 30_000)
      refute Offer.expired?(offer, 29_999)
    end

    test "an idle offer process uses 2,760 bytes" do
      offer = Offer.new({"EUR", "USD"}, 10_000, 10_850, 0)
      server = start_supervised!({OfferServer, offer})

      assert Process.info(server, :memory) == {:memory, 2760}
    end
  end
end
