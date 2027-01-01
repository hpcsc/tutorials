defmodule Shop.RepoTest do
  use Shop.DataCase, async: true

  describe "migrations" do
    test "the migrations table records each migration that ran" do
      assert Ecto.Migrator.migrations(Repo) == [
               {:up, 20_261_201_090_000, "create_products"},
               {:up, 20_261_201_090_100, "add_details_to_products"},
               {:up, 20_261_201_090_200, "add_rules_to_products"},
               {:up, 20_261_201_090_300, "add_lock_version_to_products"},
               {:up, 20_261_201_090_400, "create_categories"},
               {:up, 20_261_201_090_500, "create_tags"},
               {:up, 20_261_201_090_600, "create_orders"},
               {:up, 20_261_201_090_700, "add_name_index_to_products"}
             ]
    end

    test "a utc_datetime column has no time zone" do
      %{rows: [[type]]} =
        Repo.query!("""
        SELECT format_type(atttypid, atttypmod) FROM pg_attribute
        WHERE attrelid = 'products'::regclass AND attname = 'inserted_at'
        """)

      assert type == "timestamp(0) without time zone"
    end
  end
end
