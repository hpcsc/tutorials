defmodule Shop.ProductTest do
  use Shop.DataCase, async: true

  alias Shop.{Catalog, Category, Product, QueryLog}

  describe "cast" do
    test "keeps only the allowed keys and converts each value to the field type" do
      changeset =
        Product.changeset(%Product{}, %{
          "name" => "Pen",
          "sku" => "PEN-0001",
          "price" => "1.50",
          "id" => 99
        })

      assert changeset.changes == %{name: "Pen", sku: "PEN-0001", price: Decimal.new("1.50")}
    end

    test "turns an empty or blank string into nil" do
      changeset = Product.changeset(%Product{}, %{"name" => "", "sku" => "   ", "price" => "1"})

      assert errors_on(changeset) == %{name: ["can't be blank"], sku: ["can't be blank"]}
    end

    test "turns a blank string into the default of the field, also when the product has another value" do
      params = %{"name" => "Pen", "sku" => "PEN-0001", "price" => "1.50"}

      new = Product.changeset(%Product{}, Map.put(params, "stock", ""))
      refute Map.has_key?(new.changes, :stock)

      {:ok, pen} = Catalog.create_product(Map.put(params, "stock", "40"))
      edit = Product.changeset(pen, %{"stock" => ""})

      assert edit.changes == %{stock: 0}
      assert {:ok, %Product{}} = Repo.update(edit)
      assert Repo.get!(Product, pen.id).stock == 0
    end

    test "a value that does not cast becomes an error, not a change" do
      changeset =
        Product.changeset(%Product{}, %{
          "name" => "Pen",
          "sku" => "PEN-0001",
          "price" => "abc",
          "stock" => "five",
          "status" => "deleted"
        })

      assert changeset.changes == %{name: "Pen", sku: "PEN-0001"}

      assert errors_on(changeset) == %{
               price: ["is invalid"],
               stock: ["is invalid"],
               status: ["is invalid"]
             }
    end

    test "each type has fixed rules for the strings that it accepts" do
      status = Product.__schema__(:type, :status)

      assert Ecto.Type.cast(:integer, "5") == {:ok, 5}
      assert Ecto.Type.cast(:integer, "5.0") == :error
      assert Ecto.Type.cast(:decimal, "5.5") == {:ok, Decimal.new("5.5")}
      assert Ecto.Type.cast(:boolean, "1") == {:ok, true}
      assert Ecto.Type.cast(:boolean, "yes") == :error

      assert Ecto.Type.cast(:utc_datetime, "2026-12-05T10:00:00+02:00") ==
               {:ok, ~U[2026-12-05 08:00:00Z]}

      assert Ecto.Type.cast(:date, "2026-12-05T10:00:00Z") == {:ok, ~D[2026-12-05]}
      assert Ecto.Type.cast(status, "active") == {:ok, :active}
    end
  end

  describe "validate" do
    test "collects all errors with their templates and values" do
      changeset = Product.changeset(%Product{}, %{name: "P", sku: "bad", price: "-1"})

      refute changeset.valid?

      assert changeset.errors == [
               price:
                 {"must be greater than %{number}",
                  [validation: :number, kind: :greater_than, number: Decimal.new("0")]},
               sku: {"has invalid format", [validation: :format]},
               name:
                 {"should be at least %{count} character(s)",
                  [count: 2, validation: :length, kind: :min, type: :string]}
             ]

      assert errors_on(changeset) == %{
               name: ["should be at least 2 character(s)"],
               sku: ["has invalid format"],
               price: ["must be greater than 0"]
             }
    end

    test "validate_length counts codepoints, not graphemes" do
      precomposed = Product.changeset(%Product{}, %{name: "é", sku: "PEN-0001", price: "1"})
      combining = Product.changeset(%Product{}, %{name: "é", sku: "PEN-0001", price: "1"})

      assert errors_on(precomposed) == %{name: ["should be at least 2 character(s)"]}
      assert combining.valid?
    end

    test "an embedded schema has its own changeset and errors" do
      changeset =
        Product.changeset(%Product{}, %{
          name: "Pen",
          sku: "PEN-0001",
          price: "1",
          dimensions: %{width_cm: "10", height_cm: "-2"}
        })

      assert errors_on(changeset) == %{dimensions: %{height_cm: ["must be greater than 0"]}}
    end

    test "apply_action checks a changeset without the database" do
      assert {:ok, %Product{name: "Pen"}} =
               %Product{}
               |> Product.changeset(%{name: "Pen", sku: "PEN-0001", price: "1"})
               |> Ecto.Changeset.apply_action(:insert)

      assert {:error, %Ecto.Changeset{action: :insert}} =
               %Product{}
               |> Product.changeset(%{name: "Pen", sku: "bad", price: "1"})
               |> Ecto.Changeset.apply_action(:insert)
    end
  end

  describe "insert" do
    test "an invalid changeset sends no query" do
      {result, queries} =
        QueryLog.capture(fn ->
          Catalog.create_product(%{name: "P", sku: "bad", price: "-1"})
        end)

      assert {:error, %Ecto.Changeset{action: :insert}} = result
      assert queries == []
    end

    test "a duplicate sku comes back as a changeset error" do
      {:ok, _pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})

      {:error, changeset} =
        Catalog.create_product(%{name: "Pen 2", sku: "PEN-0001", price: "1.50"})

      assert errors_on(changeset) == %{sku: ["has already been taken"]}
    end

    test "a negative stock comes back from the check constraint" do
      {:error, changeset} =
        Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50", stock: -1})

      assert errors_on(changeset) == %{stock: ["is invalid"]}
    end

    test "an unknown category comes back from the foreign key" do
      {:error, changeset} =
        Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50", category_id: -1})

      assert errors_on(changeset) == %{category_id: ["does not exist"]}
    end

    test "a changeset without unique_constraint raises for a duplicate sku" do
      {:ok, _pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})

      changeset =
        Ecto.Changeset.cast(%Product{}, %{name: "Pen 2", sku: "PEN-0001", price: "1.50"}, [
          :name,
          :sku,
          :price
        ])

      error = assert_raise Ecto.ConstraintError, fn -> Repo.insert(changeset) end
      assert error.message =~ ~s["products_sku_index" (unique_constraint)]
    end

    test "the INSERT lists the fields of the struct, defaults included" do
      tools = Repo.insert!(%Category{name: "Tools"})

      {_result, [sql]} =
        QueryLog.capture(fn ->
          Catalog.create_product(%{
            name: "Pen",
            sku: "PEN-0001",
            price: "1.50",
            stock: 5,
            category_id: tools.id
          })
        end)

      [_, columns] = Regex.run(~r/^INSERT INTO "products" \((.+?)\) VALUES/, sql)

      assert columns |> String.split(",") |> Enum.sort() ==
               ~w("category_id" "inserted_at" "lock_version" "name" "price" "sku" "status" "stock" "updated_at")

      assert sql =~ ~s[VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING "id"]
    end

    test "an enum stores its string and an embedded schema stores JSON" do
      {:ok, product} =
        Catalog.create_product(%{
          name: "Pen",
          sku: "PEN-0001",
          price: "1.50",
          status: "active",
          dimensions: %{width_cm: 10, height_cm: 20}
        })

      %{rows: [[status, dimensions]]} =
        Repo.query!("SELECT status, dimensions FROM products WHERE id = $1", [product.id])

      assert status == "active"
      assert dimensions == %{"width_cm" => 10, "height_cm" => 20}
      assert %Product{status: :active} = Repo.get!(Product, product.id)
    end
  end

  describe "change" do
    test "change/2 does not cast, so the Repo raises for a wrong type" do
      {:ok, pen} = Catalog.create_product(%{name: "Pen", sku: "PEN-0001", price: "1.50"})

      error =
        assert_raise Ecto.ChangeError, fn ->
          pen |> Ecto.Changeset.change(stock: "five") |> Repo.update()
        end

      assert error.message ==
               ~s(value `"five"` for `Shop.Product.stock` in `update` does not match type :integer)
    end
  end

  describe "validate_search" do
    test "a changeset without a schema casts and validates a map" do
      assert Catalog.validate_search(%{"query" => "pen", "max_price" => "5"}) ==
               {:ok, %{query: "pen", max_price: Decimal.new("5")}}

      assert {:error, changeset} = Catalog.validate_search(%{"max_price" => "five"})
      assert errors_on(changeset) == %{query: ["can't be blank"], max_price: ["is invalid"]}
    end
  end
end
