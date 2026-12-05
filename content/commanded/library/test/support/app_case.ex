defmodule Library.AppCase do
  use ExUnit.CaseTemplate

  setup do
    {:ok, _apps} = Application.ensure_all_started(:library)
    Library.Repo.query!("TRUNCATE catalog_entries, projection_versions")

    on_exit(fn -> :ok = Application.stop(:library) end)
  end
end
