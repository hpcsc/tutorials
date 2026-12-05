defmodule ShopWeb.RoomChannelRefusalTest do
  use ShopWeb.ChannelCase

  import ExUnit.CaptureLog

  test "refuses a join without a name" do
    assert {:error, %{reason: "unauthorized"}} =
             ShopWeb.UserSocket
             |> socket("user_id", %{})
             |> subscribe_and_join(ShopWeb.RoomChannel, "room:lobby", %{})
  end

  test "a join to a topic without a join/3 clause crashes the channel process" do
    log =
      capture_log(fn ->
        assert {:error, %{reason: "join crashed"}} =
                 ShopWeb.UserSocket
                 |> socket("user_id", %{})
                 |> subscribe_and_join(ShopWeb.RoomChannel, "room:42", %{"name" => "Ann"})
      end)

    assert log =~ "FunctionClauseError"
  end
end
