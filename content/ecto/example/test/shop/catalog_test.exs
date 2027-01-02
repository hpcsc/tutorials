defmodule Shop.CatalogTest do
  use Shop.DataCase, async: true

  alias Shop.{Catalog, Category, Fixtures, Product, QueryLog, Tag}

  describe "upsert" do
    test "a second call with the same sku updates the row and keeps the id" do
      {:ok, first} =
        Catalog.upsert_product(%{name: "Ruler", sku: "RUL-0001", price: "2.00", stock: 3})

      {{:ok, second}, [sql]} =
        QueryLog.capture(fn ->
          Catalog.upsert_product(%{name: "Ruler", sku: "RUL-0001", price: "2.50", stock: 7})
        end)

      assert second.id == first.id
      assert {second.price, second.stock} == {Decimal.new("2.50"), 7}
      assert sql =~ ~s[ON CONFLICT ("sku") DO UPDATE SET "price" = EXCLUDED."price"]
    end
  end

  describe "insert_all" do
    test "skips the changeset, so the code must set the timestamps" do
      error =
        assert_raise Postgrex.Error, fn ->
          Repo.insert_all(Product, [%{name: "Clip", sku: "CLP-0001", price: Decimal.new("0.10")}])
        end

      assert error.postgres.code == :not_null_violation
      assert error.postgres.column == "inserted_at"
    end

    test "a utc_datetime field refuses a value with microseconds" do
      now = DateTime.utc_now()

      error =
        assert_raise ArgumentError, fn ->
          Repo.insert_all(Product, [
            %{
              name: "Clip",
              sku: "CLP-0001",
              price: Decimal.new("0.10"),
              inserted_at: now,
              updated_at: now
            }
          ])
        end

      assert error.message =~ ":utc_datetime expects microseconds to be empty"
    end

    test "import_products sets the timestamps, and the database fills the other columns" do
      assert Catalog.import_products([
               %{name: "Clip", sku: "CLP-0001", price: Decimal.new("0.10")}
             ]) ==
               {1, nil}

      assert %Product{stock: 0, status: :draft, lock_version: 1} =
               Repo.get_by!(Product, sku: "CLP-0001")
    end

    test "a map without a column that another map has sends DEFAULT" do
      {result, [sql]} =
        QueryLog.capture(fn ->
          Catalog.import_products([
            %{name: "Clip", sku: "CLP-0001", price: Decimal.new("0.10")},
            %{name: "Tape", sku: "TAP-0001", price: Decimal.new("2.50"), stock: 12}
          ])
        end)

      assert result == {2, nil}

      [_, columns, clip, tape] =
        Regex.run(~r/^INSERT INTO "products" \((.+?)\) VALUES \((.+?)\),\((.+?)\)$/, sql)

      assert columns |> String.split(",") |> Enum.sort() ==
               ~w("inserted_at" "name" "price" "sku" "stock" "updated_at")

      assert clip |> String.split(",") |> Enum.count(&(&1 == "DEFAULT")) == 1
      refute tape =~ "DEFAULT"

      assert Repo.get_by!(Product, sku: "CLP-0001").stock == 0
      assert Repo.get_by!(Product, sku: "TAP-0001").stock == 12
    end
  end

  describe "update" do
    test "a changeset with no changes sends no query" do
      {:ok, pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})

      {{:ok, same}, queries} =
        QueryLog.capture(fn -> pen |> Product.changeset(%{name: "Pen"}) |> Repo.update() end)

      assert queries == []
      assert same.updated_at == pen.updated_at
    end

    test "an optimistic lock turns a lost update into a stale error" do
      {:ok, ruler} = Catalog.create_product(%{name: "Ruler", sku: "RUL-0001", price: "2.00"})
      first_copy = Repo.get!(Product, ruler.id)
      second_copy = Repo.get!(Product, ruler.id)

      {{:ok, renamed}, queries} =
        QueryLog.capture(fn -> Catalog.rename_product(first_copy, "Ruler 30 cm") end)

      assert renamed.lock_version == 2

      assert queries == [
               "begin",
               ~s(UPDATE "products" SET "name" = $1, "lock_version" = $2, "updated_at" = $3 WHERE "id" = $4 AND "lock_version" = $5),
               "commit"
             ]

      {:error, changeset} = Catalog.rename_product(second_copy, "Ruler 12 in")
      assert errors_on(changeset) == %{lock_version: ["is stale"]}
    end

    test "a save with the version of the open page finds the change of the other person" do
      {:ok, pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})
      page = %{"id" => "#{pen.id}", "lock_version" => "#{pen.lock_version}"}

      assert {:ok, %Product{name: "Blue pen", lock_version: 2}} =
               Catalog.rename_from_form(Map.put(page, "name", "Blue pen"))

      assert {:error, changeset} = Catalog.rename_from_form(Map.put(page, "name", "Red pen"))
      assert errors_on(changeset) == %{lock_version: ["is stale"]}
      assert Repo.get!(Product, pen.id).name == "Blue pen"
    end

    test "a save with the newest version overwrites the change of the other person" do
      {:ok, pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})
      {:ok, _blue} = Product |> Repo.get!(pen.id) |> Catalog.rename_product("Blue pen")
      {:ok, _red} = Product |> Repo.get!(pen.id) |> Catalog.rename_product("Red pen")

      assert Repo.get!(Product, pen.id).name == "Red pen"
    end

    test "without stale_error_field, a lost update raises" do
      {:ok, ruler} = Catalog.create_product(%{name: "Ruler", sku: "RUL-0001", price: "2.00"})
      {:ok, _renamed} = Catalog.rename_product(ruler, "Ruler 30 cm")

      assert_raise Ecto.StaleEntryError, fn ->
        ruler
        |> Product.changeset(%{name: "Ruler 12 in"})
        |> Ecto.Changeset.optimistic_lock(:lock_version)
        |> Repo.update()
      end
    end
  end

  describe "queries" do
    test "a variable without a pin does not compile" do
      query = """
      import Ecto.Query
      alias Shop.Product

      limit = 5
      from p in Product, where: p.stock < limit
      """

      error = assert_raise Ecto.Query.CompileError, fn -> Code.eval_string(query) end

      assert error.message ==
               "unbound variable `limit` in query. If you are attempting to interpolate a value, use ^var"
    end

    test "the keyword syntax and its SQL" do
      Fixtures.catalog()

      {result, [sql]} = QueryLog.capture(fn -> Catalog.list_low_stock(5) end)

      assert result == [{"Saw", 0}, {"Hammer", 2}, {"Pencil", 3}]

      assert sql ==
               ~s{SELECT p0."name", p0."stock" FROM "products" AS p0 WHERE (p0."stock" < $1) ORDER BY p0."stock", p0."name"}
    end

    test "each filter adds one where clause, joined with AND" do
      Fixtures.catalog()
      max_price = Decimal.new("10")

      {sql, params} =
        Repo.to_sql(:all, Catalog.search_query(name: "pe", max_price: max_price, status: :active))

      assert sql =~
               ~s{WHERE (p0."name" ILIKE $1) AND (p0."price" <= $2) AND (p0."status" = $3) ORDER BY p0."name"}

      assert params == ["%pe%", max_price, "active"]
    end

    test "the filters give these products" do
      Fixtures.catalog()
      max_price = Decimal.new("10")

      names = fn filters -> filters |> Catalog.search_products() |> Enum.map(& &1.name) end

      assert names.([]) == ["Hammer", "Pen", "Pencil", "Saw", "Stapler"]
      assert names.(name: "pe") == ["Pen", "Pencil"]
      assert names.(max_price: max_price) == ["Pen", "Pencil", "Stapler"]
      assert names.(status: :active) == ["Hammer", "Pen", "Pencil"]
      assert names.(name: "pe", max_price: max_price) == ["Pen", "Pencil"]
      assert names.(name: "pe", status: :active) == ["Pen", "Pencil"]
      assert names.(max_price: max_price, status: :active) == ["Pen", "Pencil"]
      assert names.(name: "pe", max_price: max_price, status: :active) == ["Pen", "Pencil"]
    end

    test "no filter gives the whole table in name order" do
      {sql, []} = Repo.to_sql(:all, Catalog.search_query([]))

      assert sql =~ ~s{FROM "products" AS p0 ORDER BY p0."name"}
      refute sql =~ "WHERE"
    end

    test "a pinned value is a parameter, and a literal is part of the SQL text" do
      limit = 5
      ids = [1, 2, 3]

      assert Repo.to_sql(:all, from(p in Product, where: p.stock < ^limit, select: p.name)) ==
               {~s{SELECT p0."name" FROM "products" AS p0 WHERE (p0."stock" < $1)}, [5]}

      assert Repo.to_sql(:all, from(p in Product, where: p.status == :active, select: p.name)) ==
               {~s{SELECT p0."name" FROM "products" AS p0 WHERE (p0."status" = 'active')}, []}

      assert Repo.to_sql(:all, from(p in Product, where: p.id in ^ids, select: p.name)) ==
               {~s{SELECT p0."name" FROM "products" AS p0 WHERE (p0."id" = ANY($1))}, [[1, 2, 3]]}
    end

    test "the planner casts each pinned value before any SQL goes out" do
      {_result, queries} =
        QueryLog.capture(fn ->
          error =
            assert_raise Ecto.Query.CastError, fn ->
              Repo.all(from p in Product, where: p.stock < ^"five")
            end

          assert error.message =~ ~s(value `"five"` in `where` cannot be cast to type :integer)
        end)

      assert queries == []
    end

    test "the planner checks each field name before any SQL goes out" do
      error =
        assert_raise Ecto.QueryError, fn ->
          Repo.all(from p in Product, where: p.stok < 5)
        end

      assert error.message =~
               "field `stok` in `where` does not exist in schema Shop.Product"

      assert error.message =~ "Did you mean `stock`?"
    end

    test "joins, groups and subqueries" do
      Fixtures.catalog()

      assert Catalog.count_by_category() == [{"Office", 3}, {"Tools", 2}]
      assert Catalog.above_average_price() == ["Hammer", "Saw"]
    end

    test "named bindings compose in any order" do
      Fixtures.catalog()

      query =
        Catalog.products()
        |> Catalog.with_category()
        |> Catalog.in_category("Tools")
        |> order_by([product: p], p.name)
        |> select([product: p], p.name)

      assert Repo.all(query) == ["Hammer", "Saw"]
    end

    test "a row lock adds FOR UPDATE" do
      {sql, _params} =
        Repo.to_sql(:all, from(p in Product, where: p.id == ^1, lock: "FOR UPDATE"))

      assert sql =~ ~s{WHERE (p0."id" = $1) FOR UPDATE}
    end

    test "a query is a struct that keeps the pinned value apart from the expression" do
      limit = 5
      query = from(p in Product, where: p.stock < ^limit, select: p.name)

      assert %Ecto.Query{wheres: [where]} = query
      assert where.expr == {:<, [], [{{:., [], [{:&, [], [0]}, :stock]}, [], []}, {:^, [], [0]}]}
      assert where.params == [{5, {0, :stock}}]
    end
  end

  describe "associations" do
    test "an association that the code did not load is a NotLoaded struct" do
      Fixtures.catalog()
      pen = Repo.get_by!(Product, sku: "PEN-0001")

      assert %Ecto.Association.NotLoaded{} = pen.category
      assert Repo.preload(pen, :category).category.name == "Office"
    end

    test "a preload of a list runs one more query for all the structs" do
      Fixtures.catalog()

      {products, queries} =
        QueryLog.capture(fn -> Product |> Repo.all() |> Repo.preload(:category) end)

      assert length(products) == 5
      assert length(queries) == 2

      assert List.last(queries) ==
               ~s{SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at", c0."id" FROM "categories" AS c0 WHERE (c0."id" = ANY($1))}
    end

    test "a preload inside a loop runs one query for each struct" do
      Fixtures.catalog()

      {names, [products | categories]} =
        QueryLog.capture(fn ->
          from(p in Product, order_by: p.name)
          |> Repo.all()
          |> Enum.map(fn p -> {p.name, Repo.preload(p, :category).category.name} end)
        end)

      assert names == [
               {"Hammer", "Tools"},
               {"Pen", "Office"},
               {"Pencil", "Office"},
               {"Saw", "Tools"},
               {"Stapler", "Office"}
             ]

      assert products =~ ~s{FROM "products"}

      assert categories ==
               List.duplicate(
                 ~s{SELECT c0."id", c0."name", c0."inserted_at", c0."updated_at", c0."id" FROM "categories" AS c0 WHERE (c0."id" = $1)},
                 5
               )
    end

    test "a join preload runs one query" do
      Fixtures.catalog()

      {products, queries} = QueryLog.capture(fn -> Catalog.list_active_with_category() end)

      assert Enum.map(products, &{&1.name, &1.category.name}) == [
               {"Pen", "Office"},
               {"Pencil", "Office"},
               {"Hammer", "Tools"}
             ]

      assert length(queries) == 1
    end

    test "put_assoc replaces the list, and on_replace: :delete removes the join rows" do
      Fixtures.catalog()
      red = Repo.insert!(%Tag{name: "red"})
      blue = Repo.insert!(%Tag{name: "blue"})
      pen = Repo.get_by!(Product, sku: "PEN-0001")

      pen
      |> Repo.preload(:tags)
      |> Ecto.Changeset.change()
      |> Ecto.Changeset.put_assoc(:tags, [red, blue])
      |> Repo.update!()

      {product, queries} =
        QueryLog.capture(fn ->
          Repo.get!(Product, pen.id)
          |> Repo.preload(:tags)
          |> Ecto.Changeset.change()
          |> Ecto.Changeset.put_assoc(:tags, [red])
          |> Repo.update!()
        end)

      assert Enum.map(product.tags, & &1.name) == ["red"]
      assert Enum.any?(queries, &String.starts_with?(&1, ~s(DELETE FROM "products_tags")))
    end

    test "put_assoc on an association that is not loaded raises" do
      Fixtures.catalog()
      red = Repo.insert!(%Tag{name: "red"})
      pen = Repo.get_by!(Product, sku: "PEN-0001")

      error =
        assert_raise RuntimeError, fn ->
          pen |> Ecto.Changeset.change() |> Ecto.Changeset.put_assoc(:tags, [red])
        end

      assert error.message =~ "attempting to cast or change association `tags`"
    end

    test "two loads of one row give two independent structs" do
      %{tools: tools} = Fixtures.catalog()

      first = Repo.get!(Category, tools.id)
      second = Repo.get!(Category, tools.id)
      renamed = %{first | name: "Hand tools"}

      assert renamed.name == "Hand tools"
      assert second.name == "Tools"
      assert Repo.get!(Category, tools.id).name == "Tools"
    end
  end
end
