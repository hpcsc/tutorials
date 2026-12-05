defmodule ListingTest do
  use ExUnit.Case, async: true

  test "uses the defaults when the call gives no options" do
    assert Listing.join(["pen", "ink"]) == "pen, ink"
  end

  test "reads the options from the keyword list" do
    assert Listing.join(["pen", "ink", "cap"], separator: " / ", limit: 2) == "pen / ink"
  end

  test "refuses an option that it does not know" do
    error = assert_raise ArgumentError, fn -> Listing.join(["pen"], sep: "/") end

    assert error.message ==
             "unknown keys [:sep] in [sep: \"/\"], the allowed keys are: [:separator, :limit]"
  end

  test "refuses the same option twice" do
    assert_raise ArgumentError, "duplicate keys [:limit] in [limit: 2, limit: 1]", fn ->
      Listing.join(["pen"], limit: 2, limit: 1)
    end
  end
end
