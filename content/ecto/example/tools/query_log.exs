import Ecto.Query

alias Shop.Catalog.Category
alias Shop.Repo

Logger.configure(level: :debug)
Repo.all(from c in Category, where: c.name == ^"Tools")
Process.sleep(100)
