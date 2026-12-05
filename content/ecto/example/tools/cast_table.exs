alias Shop.Catalog.Product

types = [
  {":integer", :integer},
  {":decimal", :decimal},
  {":boolean", :boolean},
  {":utc_datetime", :utc_datetime},
  {":date", :date},
  {"Ecto.Enum", Product.__schema__(:type, :status)},
  {":string", :string}
]

inputs = [
  "5",
  "5.0",
  " 5",
  "five",
  "1",
  "true",
  "2026-12-05",
  "2026-12-05T10:00:00+02:00",
  "active",
  5,
  5.5,
  ""
]

for {name, type} <- types, input <- inputs do
  IO.puts("#{name}\t#{inspect(input)}\t#{inspect(Ecto.Type.cast(type, input))}")
end
