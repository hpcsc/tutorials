defmodule ShopWeb.SupplierFormLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  alias Shop.Inventory

  setup %{conn: conn} do
    %{conn: init_test_session(conn, user_id: 1)}
  end

  describe "validate" do
    test "a change shows the errors of the fields that the user used", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/suppliers/new")

      html =
        render_change(view, "validate", %{
          "supplier" => %{"name" => "", "email" => "", "_unused_email" => ""},
          "_target" => ["supplier", "name"]
        })

      assert html =~ "can&#39;t be blank"
      refute html =~ "must have the @ sign"
      assert [_one_error] = Regex.scan(~r/can&#39;t be blank/, html)
    end

    test "the changeset of the save checks each change", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/suppliers/new")

      html =
        view
        |> form("#supplier-form", supplier: %{name: "Acme", email: "acme"})
        |> render_change()

      assert html =~ "must have the @ sign and no spaces"
    end
  end

  describe "save" do
    test "a valid form creates the supplier and goes to the list", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/suppliers/new")

      view
      |> form("#supplier-form", supplier: %{name: "Acme", email: "sales@acme.example"})
      |> render_submit()

      {path, flash} = assert_redirect(view)
      assert path == ~p"/suppliers"
      assert flash["info"] == "Supplier created."
      assert [%{name: "Acme"}] = Inventory.list_suppliers(1, :name)
    end

    test "an invalid form stays on the page with the errors", %{conn: conn} do
      {:ok, view, _html} = live(conn, ~p"/suppliers/new")

      html =
        view |> form("#supplier-form", supplier: %{name: "", email: "a@b.c"}) |> render_submit()

      assert html =~ "can&#39;t be blank"
      assert Inventory.list_suppliers(1) == []
    end
  end
end
