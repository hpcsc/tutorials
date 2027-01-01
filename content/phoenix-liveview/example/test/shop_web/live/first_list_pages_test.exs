defmodule ShopWeb.FirstListPagesTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest
  import Shop.Fixtures

  alias ShopWeb.FirstListPages.{AssignPage, StreamPage}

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
end
