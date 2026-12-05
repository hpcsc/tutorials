Logger.configure(level: :warning)

import Ecto.Query

alias Shop.{Catalog, Repo}
alias Shop.Catalog.{Category, Product}

defmodule TransactionEndings do
  def capture(fun) do
    ref = make_ref()
    handler_id = {__MODULE__, ref}

    :telemetry.attach(
      handler_id,
      [:shop, :repo, :query],
      &__MODULE__.handle_event/4,
      {self(), ref}
    )

    result =
      try do
        fun.()
      rescue
        error ->
          {:raised, error.__struct__, error |> Exception.message() |> String.split("\n") |> hd()}
      after
        :telemetry.detach(handler_id)
      end

    {result, collect(ref, [])}
  end

  def handle_event(_event, _measurements, metadata, {caller, ref}) do
    if self() == caller, do: send(caller, {ref, metadata.query})
  end

  defp collect(ref, queries) do
    receive do
      {^ref, query} -> collect(ref, [query | queries])
    after
      0 -> Enum.reverse(queries)
    end
  end
end

if Repo.exists?(from c in Category, where: c.name == "Note") do
  raise "a category with the name \"Note\" exists. Delete it, then run this script again"
end

hammer = Repo.get_by(Product, sku: "HAM-0001")

{:ok, inserted_hammer} =
  if hammer,
    do: {:ok, nil},
    else: Catalog.create_product(%{name: "Hammer", sku: "HAM-0001", price: "12.00", stock: 5})

note = fn -> Repo.insert!(%Category{name: "Note"}) end

cases = [
  {"Returns {:ok, :done}",
   fn ->
     Repo.transact(fn ->
       note.()
       {:ok, :done}
     end)
   end},
  {"Returns {:error, :oops}",
   fn ->
     Repo.transact(fn ->
       note.()
       {:error, :oops}
     end)
   end},
  {"Calls Repo.rollback(:oops)",
   fn ->
     Repo.transact(fn ->
       note.()
       Repo.rollback(:oops)
     end)
   end},
  {"Raises \"oops\"",
   fn ->
     Repo.transact(fn ->
       note.()
       raise "oops"
     end)
   end},
  {"Returns :ok",
   fn ->
     Repo.transact(fn ->
       note.()
       :ok
     end)
   end},
  {"An inner Repo.transact fails",
   fn ->
     Repo.transact(fn ->
       note.()
       inner = Repo.transact(fn -> {:error, :inner} end)
       {:ok, inner}
     end)
   end},
  {"A constraint error, then one more insert",
   fn ->
     Repo.transact(fn ->
       {:error, _changeset} = Catalog.create_product(%{name: "Copy", sku: "HAM-0001", price: "1"})
       note.()
       {:ok, :noted}
     end)
   end},
  {"The same, with mode: :savepoint",
   fn ->
     Repo.transact(fn ->
       changeset = Product.changeset(%Product{}, %{name: "Copy", sku: "HAM-0001", price: "1"})
       {:error, _changeset} = Repo.insert(changeset, mode: :savepoint)
       note.()
       {:ok, :noted}
     end)
   end}
]

try do
  for {label, fun} <- cases do
    {result, queries} = TransactionEndings.capture(fun)
    saved = Repo.delete_all(from c in Category, where: c.name == "Note")

    IO.puts("""

    ### #{label}
    result: #{inspect(result)}
    SQL: #{Enum.map_join(queries, "\n     ", &String.slice(&1, 0, 70))}
    the category "Note" is saved: #{elem(saved, 0) == 1}\
    """)
  end
after
  Repo.delete_all(from c in Category, where: c.name == "Note")
  if inserted_hammer, do: Repo.delete!(inserted_hammer)
end
