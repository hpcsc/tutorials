defmodule ShopWeb.ReportPagesTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  alias ShopWeb.ReportPages.{BlockingPage, TaskPage}

  test "a click waits in the mailbox while a callback runs a slow call", %{conn: conn} do
    {:ok, view, _html} = live_isolated(conn, BlockingPage)

    load = Task.async(fn -> render_click(view, "load") end)
    Process.sleep(50)
    add = Task.async(fn -> render_click(view, "add") end)
    Process.sleep(50)

    assert {:message_queue_len, 1} = Process.info(view.pid, :message_queue_len)
    assert Task.await(load) =~ "Count: 0"

    html = Task.await(add)
    assert html =~ "Count: 1"
    assert html =~ "Report: 2 suppliers"
  end

  test "a click runs at once while a task does the slow call", %{conn: conn} do
    {:ok, view, _html} = live_isolated(conn, TaskPage)

    assert render_click(view, "load") =~ "Report: loading"

    html = render_click(view, "add")
    assert html =~ "Count: 1"
    assert html =~ "Report: loading"

    assert render_async(view, 1_000) =~ "Report: 2 suppliers"
  end
end
