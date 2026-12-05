defmodule ShopWeb.LogoUploadLiveTest do
  use ShopWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  test "an accepted file shows its progress and is saved after the submit", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/logo")

    logo =
      file_input(view, "#logo-form", :logo, [
        %{name: "logo.png", content: "not really a PNG", type: "image/png"}
      ])

    assert render_upload(logo, "logo.png") =~ "logo.png: 100%"
    assert view |> form("#logo-form") |> render_submit() =~ "Saved logo.png"
  end

  test "a file of the wrong type shows an error before the upload starts", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/logo")

    logo =
      file_input(view, "#logo-form", :logo, [
        %{name: "logo.gif", content: "GIF89a", type: "image/gif"}
      ])

    assert {:error, [[_ref, :not_accepted]]} = render_upload(logo, "logo.gif")
    assert render(view) =~ "Select a PNG or JPG file."
  end
end
