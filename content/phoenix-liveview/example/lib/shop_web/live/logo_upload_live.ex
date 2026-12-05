defmodule ShopWeb.LogoUploadLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    {:ok,
     socket
     |> assign(:uploaded, [])
     |> allow_upload(:logo, accept: ~w(.png .jpg), max_entries: 1, max_file_size: 2_000_000)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <form id="logo-form" phx-change="validate" phx-submit="save">
      <.live_file_input upload={@uploads.logo} />
      <div :for={entry <- @uploads.logo.entries}>
        <p>{entry.client_name}: {entry.progress}%</p>
        <p :for={error <- upload_errors(@uploads.logo, entry)}>{error_text(error)}</p>
      </div>
      <p :for={error <- upload_errors(@uploads.logo)}>{error_text(error)}</p>
      <button type="submit">Upload</button>
    </form>
    <p :for={name <- @uploaded}>Saved {name}</p>
    """
  end

  @impl true
  def handle_event("validate", _params, socket), do: {:noreply, socket}

  def handle_event("save", _params, socket) do
    names =
      consume_uploaded_entries(socket, :logo, fn %{path: path}, entry ->
        dest = Path.join([System.tmp_dir!(), "shop_uploads", Path.basename(path)])
        File.mkdir_p!(Path.dirname(dest))
        File.cp!(path, dest)
        {:ok, entry.client_name}
      end)

    {:noreply, update(socket, :uploaded, &(&1 ++ names))}
  end

  defp error_text(:too_large), do: "The file is larger than 2 MB."
  defp error_text(:too_many_files), do: "Select one file."
  defp error_text(:not_accepted), do: "Select a PNG or JPG file."
end
