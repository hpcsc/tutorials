defmodule Shop.ConcurrencyTest do
  use ExUnit.Case, async: false

  import Ecto.Query

  alias Ecto.Adapters.SQL.Sandbox
  alias Shop.{Catalog, Orders, Repo}
  alias Shop.Catalog.{Category, Product}

  setup do
    Sandbox.mode(Repo, :auto)

    on_exit(fn ->
      Repo.query!("TRUNCATE orders, products_tags, products, tags, categories")
      Sandbox.mode(Repo, :manual)
    end)
  end

  describe "row locks" do
    test "20 orders for the last item at the same time give one success" do
      {:ok, product} =
        Catalog.create_product(%{name: "Hammer", sku: "HAM-0001", price: "12.00", stock: 1})

      results =
        1..20
        |> Enum.map(fn _ -> Task.async(fn -> Orders.place_order(product.id, 1) end) end)
        |> Task.await_many()

      assert Enum.count(results, &match?({:ok, _}, &1)) == 1
      assert Enum.count(results, &(&1 == {:error, :insufficient_stock})) == 19
      assert Repo.get!(Product, product.id).stock == 0
    end
  end

  describe "unique indexes" do
    test "two inserts of one sku at the same time give one success and one changeset error" do
      results =
        ["Pen", "Pen 2"]
        |> Enum.map(fn name ->
          Task.async(fn ->
            Catalog.create_product(%{name: name, sku: "PEN-0001", price: "1.50"})
          end)
        end)
        |> Task.await_many()

      assert [{:ok, %Product{}}] = Enum.filter(results, &match?({:ok, _}, &1))
      assert [{:error, changeset}] = Enum.filter(results, &match?({:error, _}, &1))
      assert {"has already been taken", details} = changeset.errors[:sku]
      assert details == [constraint: :unique, constraint_name: "products_sku_index"]
    end
  end

  describe "transactions and processes" do
    test "a task inside a transaction uses another connection and does not see the new row" do
      result =
        Repo.transact(fn ->
          Repo.insert!(%Category{name: "Hidden"})
          inside = Repo.exists?(from c in Category, where: c.name == "Hidden")

          in_task =
            Task.async(fn -> Repo.exists?(from c in Category, where: c.name == "Hidden") end)
            |> Task.await()

          {:error, {inside, in_task}}
        end)

      assert result == {:error, {true, false}}
    end

    @tag capture_log: true
    test "a transaction that holds its connection longer than :timeout loses it" do
      {:ok, pool} = Repo.start_link(name: nil, pool: DBConnection.ConnectionPool, pool_size: 1)
      Repo.put_dynamic_repo(pool)
      Repo.query!("SELECT 1")

      error =
        assert_raise DBConnection.ConnectionError, fn ->
          Repo.transact(
            fn ->
              Process.sleep(1_000)
              Repo.all(Category)
              {:ok, :done}
            end,
            timeout: 200
          )
        end

      Repo.put_dynamic_repo(Repo)
      Supervisor.stop(pool)

      assert error.message == "connection is closed because of an error, disconnect or timeout"
    end
  end

  describe "the connection pool" do
    test "each query sends its times in native units" do
      parent = self()
      handler_id = {__MODULE__, make_ref()}

      {:ok, pool} = Repo.start_link(name: nil, pool: DBConnection.ConnectionPool, pool_size: 1)
      Repo.put_dynamic_repo(pool)

      :telemetry.attach(handler_id, [:shop, :repo, :query], &__MODULE__.forward/4, parent)
      Repo.all(Product)
      :telemetry.detach(handler_id)

      Repo.put_dynamic_repo(Repo)
      Supervisor.stop(pool)

      assert_received {:measurements, measurements}

      assert Map.keys(measurements) |> Enum.sort() ==
               [:decode_time, :idle_time, :query_time, :queue_time, :total_time]
    end

    test "a caller that waits for a busy pool is dropped at a later check, not after the target" do
      {:ok, pool} =
        Repo.start_link(
          name: nil,
          pool: DBConnection.ConnectionPool,
          pool_size: 1,
          queue_target: 10,
          queue_interval: 100
        )

      holder =
        Task.async(fn ->
          Repo.put_dynamic_repo(pool)
          Repo.transact(fn -> Process.sleep(1_000) && {:ok, :held} end)
        end)

      Process.sleep(20)

      caller =
        Task.async(fn ->
          Repo.put_dynamic_repo(pool)
          started = System.monotonic_time(:millisecond)
          error = assert_raise DBConnection.ConnectionError, fn -> Repo.query!("SELECT 1") end
          {error.reason, System.monotonic_time(:millisecond) - started}
        end)

      {reason, waited} = Task.await(caller, 5_000)
      Task.await(holder, 5_000)
      Supervisor.stop(pool)

      assert reason == :queue_timeout
      assert waited >= 100
      assert waited < 1_000
    end
  end

  def forward(_event, measurements, _metadata, parent) do
    if self() == parent, do: send(parent, {:measurements, measurements})
  end
end
