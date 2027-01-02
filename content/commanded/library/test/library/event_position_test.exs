defmodule Library.EventPositionTest do
  use Library.AppCase

  alias Library.{AddBook, App, BookAdded, CatalogEntry, Repo}

  defmodule Reader do
    use Commanded.Event.Handler, application: Library.App, name: "Library.Reader"

    def handle(%BookAdded{} = event, _metadata) do
      send(Library.EventPositionTest, {:read, event.book_id})
      :ok
    end
  end

  defp add(book_id), do: :ok = App.dispatch(%AddBook{book_id: book_id, title: book_id})

  defp start_reader(opts) do
    reader = start_supervised!({Reader, opts}, id: :reader)
    wait_until_idle(reader)
    reader
  end

  defp wait_until_idle(reader), do: :sys.get_state(reader)

  describe "a handler with a new name" do
    setup do
      Process.register(self(), __MODULE__)
      reader = start_reader(name: "old name", start_from: :current)
      add("dune")
      assert_receive {:read, "dune"}
      wait_until_idle(reader)

      :ok = stop_supervised!(:reader)
      add("emma")
    end

    test "gets no old events with start_from: :current, also not an event that it did not handle" do
      start_reader(name: "new name", start_from: :current)
      add("ulysses")

      assert_receive {:read, "ulysses"}
      refute_received {:read, _book_id}
    end

    test "gets all old events again with start_from: :origin" do
      start_reader(name: "new name", start_from: :origin)

      assert_receive {:read, "dune"}
      assert_receive {:read, "emma"}
    end

    test "continues after its last event when the name does not change" do
      start_reader(name: "old name", start_from: :current)

      assert_receive {:read, "emma"}
      refute_received {:read, _book_id}
    end
  end

  test "the projector skips an event whose number is not higher than the stored number" do
    Repo.query!("""
    INSERT INTO projection_versions VALUES ('Library.CatalogProjector', 2, now(), now())
    """)

    for book_id <- ["dune", "emma", "ulysses"] do
      :ok = App.dispatch(%AddBook{book_id: book_id, title: book_id}, consistency: :strong)
    end

    assert [%CatalogEntry{book_id: "ulysses"}] = Repo.all(CatalogEntry)
  end
end
