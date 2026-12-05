defmodule Shop.SandboxTest do
  use Shop.DataCase, async: true

  alias Ecto.Adapters.SQL.Sandbox
  alias Shop.Catalog.Category

  defp count_in(fun) do
    parent = self()

    pid =
      spawn(fn ->
        receive do
          :go ->
            result =
              try do
                {:ok, fun.()}
              rescue
                error -> {:raised, error}
              end

            send(parent, {:result, result})
        end
      end)

    {pid, fn -> send(pid, :go) end}
  end

  describe "ownership" do
    test "a task that the test starts uses the connection of the test" do
      Repo.insert!(%Category{name: "Tools"})

      count = Task.async(fn -> Repo.aggregate(Category, :count) end) |> Task.await()

      assert count == 1
    end

    test "a process from spawn has no connection" do
      {_pid, go} = count_in(fn -> Repo.aggregate(Category, :count) end)
      go.()

      assert_receive {:result, {:raised, %DBConnection.OwnershipError{} = error}}, 2_000
      assert error.message =~ "cannot find ownership process for"
    end

    test "an allowed process uses the connection of the test" do
      Repo.insert!(%Category{name: "Tools"})

      {pid, go} = count_in(fn -> Repo.aggregate(Category, :count) end)
      :ok = Sandbox.allow(Repo, self(), pid)
      go.()

      assert_receive {:result, {:ok, 1}}, 2_000
    end
  end
end
