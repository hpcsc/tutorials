Logger.configure(level: :warning)

alias Shop.Catalog.{Category, Product}
alias Shop.Repo

repo_functions = Repo.__info__(:functions)
names = repo_functions |> Keyword.keys() |> Enum.uniq() |> length()
IO.puts("Shop.Repo has #{length(repo_functions)} functions with #{names} names")

IO.inspect(Product.__info__(:functions), label: "Product.__info__(:functions)")
IO.inspect(Product.__schema__(:fields), label: "Product.__schema__(:fields)")
IO.inspect(Product.__schema__(:associations), label: "Product.__schema__(:associations)")
IO.inspect(%Product{name: "Pen"}, label: "%Product{name: \"Pen\"}", pretty: true)

category = Repo.insert!(%Category{name: "Reflection #{System.unique_integer([:positive])}"})
IO.inspect(category.__meta__, label: "__meta__ after Repo.insert!/2")
{:ok, deleted} = Repo.delete(category)
IO.inspect(deleted.__meta__, label: "__meta__ after Repo.delete/2")
