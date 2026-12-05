defmodule Shop.Fixtures do
  alias Shop.Catalog.{Category, Product}
  alias Shop.Repo

  def catalog do
    tools = Repo.insert!(%Category{name: "Tools"})
    office = Repo.insert!(%Category{name: "Office"})

    for {name, sku, price, stock, category, status} <- [
          {"Pen", "PEN-0001", "1.50", 40, office, :active},
          {"Pencil", "PCL-0001", "0.80", 3, office, :active},
          {"Hammer", "HAM-0001", "12.00", 2, tools, :active},
          {"Saw", "SAW-0001", "19.00", 0, tools, :draft},
          {"Stapler", "STP-0001", "7.50", 8, office, :archived}
        ] do
      Repo.insert!(%Product{
        name: name,
        sku: sku,
        price: Decimal.new(price),
        stock: stock,
        status: status,
        category_id: category.id
      })
    end

    %{tools: tools, office: office}
  end
end
