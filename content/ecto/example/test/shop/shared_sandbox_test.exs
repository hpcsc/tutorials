defmodule Shop.SharedSandboxTest do
  use Shop.DataCase, async: false

  alias Shop.Catalog.Category

  describe "shared mode" do
    test "any process uses the connection of the test" do
      Repo.insert!(%Category{name: "Tools"})
      parent = self()

      spawn(fn -> send(parent, {:count, Repo.aggregate(Category, :count)}) end)

      assert_receive {:count, 1}, 2_000
    end
  end
end
