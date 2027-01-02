defmodule ShopWeb.FirstListPagesTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest
  import Shop.Fixtures

  alias Shop.Inventory.Supplier
  alias Shop.Repo
  alias ShopWeb.FirstListPages.{AssignPage, SortEventPage, StreamPage, UncheckedDeletePage}

  for page <- [AssignPage, StreamPage] do
    test "#{inspect(page)} lists the suppliers by name and deletes one", %{conn: conn} do
      supplier_fixture(1, name: "Bolt")
      supplier_fixture(1, name: "Acme")
      {:ok, view, html} = live_isolated(conn, unquote(page), session: %{"user_id" => 1})
      assert html =~ ~r/Acme.*Bolt/s

      html = view |> element("li:first-child button") |> render_click()

      refute html =~ "Acme"
      assert html =~ "Bolt"
    end
  end

  test "a sort with an event is lost when the page loads again", %{conn: conn} do
    supplier_fixture(1, name: "Acme", email: "z@example.com")
    supplier_fixture(1, name: "Bolt", email: "a@example.com")
    {:ok, view, html} = live_isolated(conn, SortEventPage, session: %{"user_id" => 1})
    assert html =~ ~r/Acme.*Bolt/s

    assert view |> element("button", "By email") |> render_click() =~ ~r/Bolt.*Acme/s

    {:ok, _view, html} = live_isolated(conn, SortEventPage, session: %{"user_id" => 1})
    assert html =~ ~r/Acme.*Bolt/s
  end

  test "a delete with no check of the user deletes the supplier of another user", %{conn: conn} do
    other = supplier_fixture(2, name: "Other")

    {:ok, view, html} = live_isolated(conn, UncheckedDeletePage, session: %{"user_id" => 1})
    refute html =~ "Other"

    render_hook(view, "delete", %{"id" => other.id})

    refute Repo.get(Supplier, other.id)
  end
end
