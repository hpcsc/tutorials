defmodule ShopWeb.StockLiveTest do
  use ShopWeb.ConnCase, async: false

  import Phoenix.LiveViewTest

  describe "mount" do
    test "the HTTP render and the connected render show the same start values", %{conn: conn} do
      static_html = conn |> get(~p"/stock") |> html_response(200)
      {:ok, _view, connected_html} = live(conn, ~p"/stock")

      for html <- [static_html, connected_html] do
        assert html =~ "In stock: 3"
        assert html =~ "Sold: 0"
      end
    end
  end

  describe "sell" do
    test "a sale lowers the stock and raises the sold count", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/stock")

      html = view |> element("button", "Sell one") |> render_click()

      assert html =~ "In stock: 2"
      assert html =~ "Sold: 1"
    end

    test "a click sends the value of the button in the params", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/stock")

      assert render_click(view, "sell", %{"value" => ""}) =~ "In stock: 2"
    end

    test "a sale changes only the page with the click", %{conn: conn} do
      {:ok, first, _html} = live(conn, ~p"/stock")
      {:ok, second, _html} = live(conn, ~p"/stock")

      render_click(first, "sell")

      assert render(first) =~ "In stock: 2"
      assert render(second) =~ "In stock: 3"
    end
  end

  describe "restock" do
    test "a broadcast from another process raises the stock on the open page", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/stock")

      ShopWeb.StockLive.restock(5)

      assert render(view) =~ "In stock: 8"
    end

    test "one restock updates every open page", %{conn: conn} do
      {:ok, first, _html} = live(conn, ~p"/stock")
      {:ok, second, _html} = live(conn, ~p"/stock")

      ShopWeb.StockLive.restock(5)

      assert render(first) =~ "In stock: 8"
      assert render(second) =~ "In stock: 8"
    end
  end

  describe "a crash" do
    @describetag :capture_log

    test "a sale with no stock crashes the process of the page", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/stock")
      for _ <- 1..3, do: render_click(view, "sell")

      Process.flag(:trap_exit, true)

      assert {{:function_clause, [{ShopWeb.StockLive, :handle_event, _args, _location} | _]},
              _call} =
               catch_exit(render_click(view, "sell"))

      refute Process.alive?(view.pid)
    end

    test "a new mount after the crash starts from the start values", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/stock")
      for _ <- 1..3, do: render_click(view, "sell")
      Process.flag(:trap_exit, true)
      catch_exit(render_click(view, "sell"))

      {:ok, _view, html} = live(conn, ~p"/stock")

      assert html =~ "In stock: 3"
      assert html =~ "Sold: 0"
    end
  end
end
