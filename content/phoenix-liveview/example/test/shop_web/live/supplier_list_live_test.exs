defmodule ShopWeb.SupplierListLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest
  import Shop.Fixtures

  alias Shop.Inventory.Supplier
  alias Shop.Repo

  setup %{conn: conn} do
    %{conn: init_test_session(conn, user_id: 1)}
  end

  describe "mount" do
    test "a visitor with no user in the session goes to the home page" do
      assert {:error, {:redirect, %{to: "/"}}} = live(build_conn(), ~p"/suppliers")
    end

    test "the page lists only the suppliers of the user", %{conn: conn} do
      supplier_fixture(1, name: "Beta")
      supplier_fixture(2, name: "Other")

      {:ok, _view, html} = live(conn, ~p"/suppliers")

      assert html =~ "Beta"
      refute html =~ "Other"
    end
  end

  describe "sort" do
    test "a patch link changes the URL and the order, and keeps the process", %{conn: conn} do
      supplier_fixture(1, name: "Beta", email: "a@example.com")
      supplier_fixture(1, name: "Alpha", email: "z@example.com")
      {:ok, view, html} = live(conn, ~p"/suppliers")
      pid = view.pid
      assert html =~ ~r/Alpha.*Beta/s

      html = view |> element("a", "By email") |> render_click()

      assert_patch(view, ~p"/suppliers?sort=email")
      assert html =~ ~r/Beta.*Alpha/s
      assert view.pid == pid
    end

    test "a new page load with the sort in the URL gives the same order", %{conn: conn} do
      supplier_fixture(1, name: "Beta", email: "a@example.com")
      supplier_fixture(1, name: "Alpha", email: "z@example.com")

      {:ok, _view, html} = live(conn, ~p"/suppliers?sort=email")

      assert html =~ ~r/Beta.*Alpha/s
    end
  end

  describe "real-time updates" do
    test "a supplier that another process creates appears on the open page", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/suppliers")

      supplier_fixture(1, name: "Gamma")

      assert render(view) =~ "Gamma"
    end

    test "a new supplier goes to the end of an open page, and the next sort puts it in its place",
         %{conn: conn} do
      supplier_fixture(1, name: "Beta", email: "b@example.com")
      {:ok, view, _html} = live(conn, ~p"/suppliers")

      supplier_fixture(1, name: "Alpha", email: "a@example.com")
      assert render(view) =~ ~r/Beta.*Alpha/s

      assert view |> element("a", "By name") |> render_click() =~ ~r/Alpha.*Beta/s
    end
  end

  describe "delete" do
    test "the owner deletes a supplier", %{conn: conn} do
      supplier = supplier_fixture(1, name: "Beta")
      {:ok, view, _html} = live(conn, ~p"/suppliers")

      view |> element("#suppliers-#{supplier.id} button", "Delete") |> render_click()

      refute render(view) =~ "Beta"
      refute Repo.get(Supplier, supplier.id)
    end

    @tag :capture_log
    test "a forged event for the supplier of another user crashes the process and changes nothing",
         %{conn: conn} do
      other = supplier_fixture(2, name: "Other")
      {:ok, view, _html} = live(conn, ~p"/suppliers")
      Process.flag(:trap_exit, true)

      {reason, _call} = catch_exit(render_hook(view, "delete", %{"id" => other.id}))

      assert {%Ecto.NoResultsError{}, _stack} = reason

      assert Repo.get(Supplier, other.id)
    end
  end
end
