defmodule ShopWeb.ShipmentLive do
  use ShopWeb, :live_view

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, shipped_at: ~U[2026-12-04 09:30:00Z])}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <button id="toggle" phx-click={JS.toggle(to: "#details")}>Details</button>
    <div id="details" class="hidden">Shipped from Sydney.</div>

    <time id="shipped-at" phx-hook=".LocalTime" datetime={@shipped_at}>{@shipped_at}</time>
    <script :type={Phoenix.LiveView.ColocatedHook} name=".LocalTime">
      export default {
        mounted() { this.format() },
        updated() { this.format() },
        format() {
          this.el.textContent = new Date(this.el.getAttribute("datetime")).toLocaleString()
        }
      }
    </script>
    """
  end
end
