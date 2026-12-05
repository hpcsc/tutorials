defmodule Library.Lending.CatalogProjector do
  use Commanded.Projections.Ecto,
    application: Library.App,
    repo: Library.Repo,
    name: "Library.Lending.CatalogProjector",
    consistency: :strong

  alias Library.Lending.{BookAdded, BookLent, BookReturned, CatalogEntry, LoanCancelled}

  project %BookAdded{} = event, _metadata, fn multi ->
    entry = %CatalogEntry{book_id: event.book_id, title: event.title, status: "available"}
    Ecto.Multi.insert(multi, :catalog_entry, entry)
  end

  project %BookLent{} = event, _metadata, fn multi ->
    update_entry(multi, event.book_id, status: "lent", member_id: event.member_id)
  end

  project %BookReturned{} = event, _metadata, fn multi ->
    update_entry(multi, event.book_id, status: "available", member_id: nil)
  end

  project %LoanCancelled{} = event, _metadata, fn multi ->
    update_entry(multi, event.book_id, status: "available", member_id: nil)
  end

  defp update_entry(multi, book_id, changes) do
    query = from(e in CatalogEntry, where: e.book_id == ^book_id)
    Ecto.Multi.update_all(multi, :catalog_entry, query, set: changes)
  end
end
