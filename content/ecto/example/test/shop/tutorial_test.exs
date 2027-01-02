defmodule Shop.TutorialTest do
  use Shop.DataCase, async: true

  @sections "../../../index.md"
            |> Path.expand(__DIR__)
            |> File.read!()
            |> String.split(~r/^## /m)
            |> Map.new(fn section -> {section |> String.split(".") |> hd(), section} end)

  @walk @sections["2"]

  @first_forms [
    "cast(attrs, [:name, :sku, :price, :stock, :status])",
    "product = Repo.get!(Product, product_id)"
  ]

  defp blocks(text) do
    ~r/```elixir\n(.*?)```/s
    |> Regex.scan(text, capture: :all_but_first)
    |> List.flatten()
  end

  defp indent(block, spaces) do
    String.replace(block, ~r/^(?=.)/m, String.duplicate(" ", spaces))
  end

  test "each module and function after the walk is code from this project" do
    sources =
      "../../{lib,test,priv}/**/*.{ex,exs}"
      |> Path.expand(__DIR__)
      |> Path.wildcard()
      |> Enum.concat([Path.expand("../../mix.exs", __DIR__)])
      |> Enum.map(&File.read!/1)

    code =
      for {number, section} <- @sections,
          number != "2",
          block <- blocks(section),
          block =~ ~r/\Adef/,
          not String.contains?(block, @first_forms),
          do: String.trim_trailing(block)

    assert length(code) > 15

    for block <- code do
      assert Enum.any?(sources, fn source ->
               Enum.any?([0, 2], &String.contains?(source, indent(block, &1)))
             end),
             "this block is not in the project:\n#{block}"
    end
  end

  test "the walk puts one product into the table and reads it back" do
    schema = Enum.find(blocks(@walk), &(&1 =~ "defmodule Shop.Product do"))
    schema |> String.replace("Shop.Product", "Walk.Product") |> Code.compile_string()

    script =
      @walk
      |> blocks()
      |> Enum.drop_while(&(not String.starts_with?(&1, "alias Shop.{Product, Repo}")))
      |> Enum.join("\n")
      |> String.replace("alias Shop.{Product, Repo}", "alias Walk.Product\nalias Shop.Repo")

    {products, binding} = Code.eval_string(script)

    assert [%{name: "Pen", sku: "PEN-0001", price: price}] = products
    assert price == Decimal.new("1.50")
    assert [price: {"must be greater than %{number}", _details}] = binding[:changeset].errors
  end
end
