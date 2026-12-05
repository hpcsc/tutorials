defmodule ShopWeb.StreamMemoryTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  alias ShopWeb.MemoryPages.{AssignPage, StreamPage}

  defp memory(pid) do
    :erlang.garbage_collect(pid)
    {:memory, bytes} = :erlang.process_info(pid, :memory)
    bytes
  end

  test "a stream keeps the rows out of the memory of the process", %{conn: conn} do
    {:ok, stream_view, stream_html} = live_isolated(conn, StreamPage, session: %{"count" => 1000})
    {:ok, assign_view, assign_html} = live_isolated(conn, AssignPage, session: %{"count" => 1000})

    assert stream_html =~ "Supplier 1000"
    assert assign_html =~ "Supplier 1000"
    assert memory(stream_view.pid) < 20_000
    assert memory(assign_view.pid) > 20 * memory(stream_view.pid)
  end

  test "the memory of a stream page does not grow with the number of rows", %{conn: conn} do
    {:ok, small, _html} = live_isolated(conn, StreamPage, session: %{"count" => 10})
    {:ok, large, _html} = live_isolated(conn, StreamPage, session: %{"count" => 1000})

    assert_in_delta memory(large.pid), memory(small.pid), 2_000
  end
end
