alias Shop.Repo

defmodule Rollback.CreateLabels do
  use Ecto.Migration

  def change do
    create table(:labels) do
      add :name, :string
    end

    create index(:labels, [:name])
    create constraint(:labels, :name_not_empty, check: "name <> ''")
  end
end

defmodule Rollback.AddColor do
  use Ecto.Migration

  def change do
    alter table(:labels) do
      add :color, :string
    end
  end
end

defmodule Rollback.RemoveColor do
  use Ecto.Migration

  def change do
    alter table(:labels) do
      remove :color
    end
  end
end

defmodule Rollback.RenameLabels do
  use Ecto.Migration

  def change do
    rename table(:labels), to: table(:stickers)
  end
end

defmodule Rollback.CreatePlainLabels do
  use Ecto.Migration

  def change do
    create table(:labels) do
      add :name, :string
    end
  end
end

defmodule Rollback.RemoveName do
  use Ecto.Migration

  def change do
    alter table(:labels) do
      remove :name, :string
    end
  end
end

defmodule Rollback.ModifyName do
  use Ecto.Migration

  def change do
    alter table(:products) do
      modify :name, :text
    end
  end
end

defmodule Rollback.ModifyNameFrom do
  use Ecto.Migration

  def change do
    alter table(:products) do
      modify :name, :text, from: :string
    end
  end
end

defmodule Rollback.ExecuteUpdate do
  use Ecto.Migration

  def change do
    execute("UPDATE products SET stock = 0 WHERE stock IS NULL")
  end
end

defmodule Rollback.ExecuteBoth do
  use Ecto.Migration

  def change do
    execute("CREATE EXTENSION IF NOT EXISTS citext", "DROP EXTENSION IF EXISTS citext")
  end
end

defmodule Rollback.DropTagsOld do
  use Ecto.Migration

  def change do
    drop table(:tags_old)
  end
end

defmodule Rollback do
  @versions 20_991_231_000_001..20_991_231_000_011

  def up(version, migration) do
    IO.puts("\n### up #{inspect(migration)}")
    Ecto.Migrator.up(Repo, version, migration, log: :info, log_migrations_sql: :info)
    Logger.flush()
  end

  def down(version, migration) do
    IO.puts("\n### down #{inspect(migration)}")

    try do
      Ecto.Migrator.down(Repo, version, migration, log: :info, log_migrations_sql: :info)
      Logger.flush()
    rescue
      error in Ecto.MigrationError -> IO.puts("** (Ecto.MigrationError) " <> error.message)
    end
  end

  def clean do
    Repo.query!("DELETE FROM schema_migrations WHERE version = ANY($1)", [Enum.to_list(@versions)])

    Repo.query!("DROP TABLE IF EXISTS labels, stickers, tags_old")
    Repo.query!("DROP EXTENSION IF EXISTS citext")

    %{rows: [[type]]} =
      Repo.query!("""
      SELECT format_type(atttypid, atttypmod) FROM pg_attribute
      WHERE attrelid = 'products'::regclass AND attname = 'name'
      """)

    if type != "character varying(255)" do
      Repo.query!("ALTER TABLE products ALTER COLUMN name TYPE varchar(255)")
    end
  end
end

Logger.configure(level: :warning)
Rollback.clean()
Logger.configure(level: :info)

try do
  Rollback.up(20_991_231_000_001, Rollback.CreateLabels)
  Rollback.up(20_991_231_000_002, Rollback.AddColor)
  Rollback.down(20_991_231_000_002, Rollback.AddColor)
  Rollback.up(20_991_231_000_002, Rollback.AddColor)
  Rollback.up(20_991_231_000_003, Rollback.RemoveColor)
  Rollback.down(20_991_231_000_003, Rollback.RemoveColor)
  Rollback.up(20_991_231_000_004, Rollback.RenameLabels)
  Rollback.down(20_991_231_000_004, Rollback.RenameLabels)
  Rollback.down(20_991_231_000_001, Rollback.CreateLabels)
  Rollback.up(20_991_231_000_005, Rollback.CreatePlainLabels)
  Rollback.up(20_991_231_000_006, Rollback.RemoveName)
  Rollback.down(20_991_231_000_006, Rollback.RemoveName)
  Rollback.up(20_991_231_000_007, Rollback.ModifyName)
  Rollback.down(20_991_231_000_007, Rollback.ModifyName)
  Rollback.up(20_991_231_000_008, Rollback.ModifyNameFrom)
  Rollback.down(20_991_231_000_008, Rollback.ModifyNameFrom)
  Rollback.up(20_991_231_000_009, Rollback.ExecuteUpdate)
  Rollback.down(20_991_231_000_009, Rollback.ExecuteUpdate)
  Rollback.up(20_991_231_000_010, Rollback.ExecuteBoth)
  Rollback.down(20_991_231_000_010, Rollback.ExecuteBoth)
  Repo.query!("CREATE TABLE tags_old (id bigserial PRIMARY KEY)")
  Rollback.up(20_991_231_000_011, Rollback.DropTagsOld)
  Rollback.down(20_991_231_000_011, Rollback.DropTagsOld)
after
  Logger.configure(level: :warning)
  Rollback.clean()
end
