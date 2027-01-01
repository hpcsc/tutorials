defmodule Shop.ProductTest do
  use Shop.DataCase, async: true

  alias Shop.{Product, QueryLog}

  @pen %{"name" => "Pen", "sku" => "PEN-0001", "price" => "1.50"}

  describe "one product in, one product out" do
    test "the changeset converts the strings of a form and sends nothing" do
      {changeset, queries} = QueryLog.capture(fn -> Product.changeset(%Product{}, @pen) end)

      assert changeset.valid?
      assert changeset.changes == %{name: "Pen", sku: "PEN-0001", price: Decimal.new("1.50")}
      assert queries == []
    end

    test "the Repo saves a valid changeset and returns a struct with an id" do
      {{:ok, product}, [sql]} =
        QueryLog.capture(fn -> %Product{} |> Product.changeset(@pen) |> Repo.insert() end)

      assert %Product{name: "Pen", id: id} = product
      assert is_integer(id)

      assert sql =~
               ~r/^INSERT INTO "products" \(.+\) VALUES \(\$1,\$2,\$3,\$4,\$5\) RETURNING "id"$/
    end

    test "the Repo returns an invalid changeset and sends no SQL" do
      changeset = Product.changeset(%Product{}, %{@pen | "price" => "-1"})

      {{:error, changeset}, queries} = QueryLog.capture(fn -> Repo.insert(changeset) end)

      assert changeset.errors == [
               price:
                 {"must be greater than %{number}",
                  [validation: :number, kind: :greater_than, number: Decimal.new("0")]}
             ]

      assert queries == []
    end

    test "a query is data until the Repo runs it" do
      for {name, sku, price} <- [
            {"Pen", "PEN-0001", "1.50"},
            {"Pencil", "PCL-0001", "0.80"},
            {"Hammer", "HAM-0001", "12.00"}
          ] do
        %Product{}
        |> Product.changeset(%{name: name, sku: sku, price: price})
        |> Repo.insert!()
      end

      {query, queries} =
        QueryLog.capture(fn -> from p in Product, where: p.price < 5, order_by: p.name end)

      assert queries == []

      {products, [sql]} = QueryLog.capture(fn -> Repo.all(query) end)

      assert [%Product{name: "Pen"}, %Product{name: "Pencil"}] = products

      assert sql ==
               ~s{SELECT p0."id", p0."name", p0."sku", p0."price", p0."inserted_at", p0."updated_at" FROM "products" AS p0 WHERE (p0."price" < 5) ORDER BY p0."name"}
    end
  end
end
