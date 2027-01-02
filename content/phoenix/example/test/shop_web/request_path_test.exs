defmodule ShopWeb.RequestPathTest do
  use ShopWeb.ConnCase, async: true

  import Shop.InventoryFixtures

  @secure_headers ~w(x-permitted-cross-domain-policies x-content-type-options content-security-policy referrer-policy)

  defp header_names(conn), do: Enum.map(conn.resp_headers, &elem(&1, 0))

  describe "a GET of an HTML page" do
    test "runs the browser pipeline and renders the template", %{conn: conn} do
      supplier = supplier_fixture(name: "Acme")

      conn = get(conn, ~p"/suppliers/#{supplier}")

      assert html_response(conn, 200) =~ "Acme"
      assert conn.assigns.current_scope == nil
      assert conn.assigns.flash == %{}
      assert conn.assigns.shop_name == "Green Tea Shop"
      assert conn.state == :sent
      assert [_request_id] = get_resp_header(conn, "x-request-id")
      assert Enum.all?(@secure_headers, &(&1 in header_names(conn)))
    end

    test "path params win over query params with the same name", %{conn: conn} do
      supplier = supplier_fixture(name: "Acme")

      conn = get(conn, "/suppliers/#{supplier.id}?id=999999")

      assert html_response(conn, 200) =~ "Acme"
      assert conn.params["id"] == to_string(supplier.id)
      assert conn.query_params["id"] == "999999"
    end
  end

  describe "a POST of the supplier form" do
    test "the form sends its fields under the key supplier", %{conn: conn} do
      html = conn |> get(~p"/suppliers/new") |> html_response(200)

      assert html =~ ~s(name="supplier[name]")
      assert html =~ ~s(name="supplier[email]")
    end

    test "a name without an email shows the form again with the name and the error", %{conn: conn} do
      conn = post(conn, ~p"/suppliers", supplier: %{name: "Cord", email: ""})

      html = html_response(conn, 200)
      assert html =~ ~s(value="Cord")
      assert html =~ "can&#39;t be blank"
    end

    test "a name and an email go to the page of the supplier, with a message", %{conn: conn} do
      conn = post(conn, ~p"/suppliers", supplier: %{name: "Cord", email: "info@cord.test"})
      path = redirected_to(conn)

      html = conn |> get(path) |> html_response(200)
      assert html =~ "Cord"
      assert html =~ "Supplier created successfully."
    end

    test "a changeset without an email is not valid" do
      changeset =
        Shop.Inventory.Supplier.changeset(%Shop.Inventory.Supplier{}, %{"name" => "Cord"})

      refute changeset.valid?
      assert changeset.errors == [email: {"can't be blank", [validation: :required]}]
    end
  end

  describe "the params" do
    test "a nested map from the body replaces the nested map from the query" do
      conn =
        Plug.Test.conn(:post, "/suppliers?supplier[name]=query&page=2", "supplier[email]=body")
        |> put_req_header("content-type", "application/x-www-form-urlencoded")
        |> Plug.Parsers.call(Plug.Parsers.init(parsers: [:urlencoded], pass: ["*/*"]))

      assert conn.query_params == %{"page" => "2", "supplier" => %{"name" => "query"}}
      assert conn.params == %{"page" => "2", "supplier" => %{"email" => "body"}}
    end
  end

  describe "a POST of JSON" do
    setup %{conn: conn} do
      {:ok, conn: put_req_header(conn, "authorization", "Bearer test-key")}
    end

    test "a valid body gives 201 with a location header", %{conn: conn} do
      conn = post(conn, ~p"/api/orders", order: %{reference: "A-1", total: "19.90"})

      assert %{"data" => %{"id" => id, "reference" => "A-1", "total" => "19.90"}} =
               json_response(conn, 201)

      assert get_resp_header(conn, "location") == ["/api/orders/#{id}"]
      assert conn.assigns.api_client == :partner
    end

    test "an invalid body goes to the fallback controller and gives 422", %{conn: conn} do
      conn = post(conn, ~p"/api/orders", order: %{reference: "", total: "abc"})

      assert json_response(conn, 422) == %{
               "errors" => %{"reference" => ["can't be blank"], "total" => ["is invalid"]}
             }
    end

    test "a request without the key halts in the pipeline", %{conn: conn} do
      conn =
        conn
        |> delete_req_header("authorization")
        |> post(~p"/api/orders", order: %{reference: "A-1", total: "19.90"})

      assert conn.halted
      assert json_response(conn, 401) == %{"error" => "unauthorized"}
      refute Map.has_key?(conn.private, :phoenix_controller)
    end
  end

  describe "errors" do
    test "a path with no route gives 404 without the browser pipeline", %{conn: conn} do
      conn = get(conn, "/nope")

      assert html_response(conn, 404) == "Not Found"
      refute "content-security-policy" in header_names(conn)
    end

    test "a supplier that does not exist raises Ecto.NoResultsError, which gives 404", %{
      conn: conn
    } do
      {status, _headers, body} =
        assert_error_sent 404, fn -> get(conn, ~p"/suppliers/999999") end

      assert status == 404
      assert body == "Not Found"
    end

    test "an id that is not an integer raises Ecto.Query.CastError, which gives 400", %{
      conn: conn
    } do
      assert_error_sent 400, fn -> get(conn, "/suppliers/abc") end
    end

    test "the word new is an id for a resource without a :new route, which gives 400", %{
      conn: conn
    } do
      conn = put_req_header(conn, "authorization", "Bearer test-key")

      assert_error_sent 400, fn -> get(conn, "/api/orders/new") end
    end

    test "a form POST without a CSRF token raises, which gives 403", %{conn: conn} do
      conn = put_private(conn, :plug_skip_csrf_protection, false)

      assert_error_sent 403, fn ->
        post(conn, ~p"/suppliers", supplier: %{name: "Bolt", email: "b@bolt.test"})
      end
    end

    test "Plug.Exception gives the status of each exception" do
      assert Plug.Exception.status(%Ecto.NoResultsError{message: ""}) == 404
      assert Plug.Exception.status(%Plug.CSRFProtection.InvalidCSRFTokenError{}) == 403
      assert Plug.Exception.status(%Phoenix.Router.NoRouteError{}) == 404
      assert Plug.Exception.status(%RuntimeError{}) == 500
    end
  end

  describe "the test conn" do
    test "skips the CSRF check, so a form POST without a token succeeds", %{conn: conn} do
      conn = post(conn, ~p"/suppliers", supplier: %{name: "Bolt", email: "b@bolt.test"})

      assert redirected_to(conn) =~ "/suppliers/"
    end

    test "a second request keeps the authorization header and drops a custom header", %{
      conn: conn
    } do
      conn =
        conn
        |> put_req_header("authorization", "Bearer test-key")
        |> put_req_header("x-api-version", "2")
        |> get(~p"/api/orders")

      assert json_response(conn, 200)

      conn = get(conn, ~p"/api/orders")

      assert get_req_header(conn, "authorization") == ["Bearer test-key"]
      assert get_req_header(conn, "x-api-version") == []
    end
  end

  describe "a used test conn" do
    test "rejects a new request header until recycle/1 builds a new conn", %{conn: conn} do
      conn =
        conn
        |> put_req_header("authorization", "Bearer test-key")
        |> get(~p"/api/orders")

      assert_raise Plug.Conn.AlreadySentError, fn ->
        put_req_header(conn, "x-api-version", "2")
      end

      conn =
        conn
        |> recycle()
        |> put_req_header("x-api-version", "2")
        |> get(~p"/api/orders")

      assert get_req_header(conn, "x-api-version") == ["2"]
      assert get_req_header(conn, "authorization") == ["Bearer test-key"]
    end
  end

  describe "a sent response" do
    test "rejects a change to the response, but accepts a new assign", %{conn: conn} do
      conn = send_resp(conn, 204, "")

      assert conn.state == :sent
      assert_raise Plug.Conn.AlreadySentError, fn -> put_resp_header(conn, "x-late", "1") end
      assert_raise Plug.Conn.AlreadySentError, fn -> put_status(conn, 500) end
      assert assign(conn, :late, true).assigns.late
    end
  end
end
