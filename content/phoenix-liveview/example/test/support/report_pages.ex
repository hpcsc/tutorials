defmodule ShopWeb.ReportPages do
  def slow_report do
    Process.sleep(200)
    "2 suppliers"
  end
end

defmodule ShopWeb.ReportPages.BlockingPage do
  use ShopWeb, :live_view

  import ShopWeb.ReportPages

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, count: 0, report: "none")}
  end

  @impl true
  def handle_event("load", _params, socket) do
    {:noreply, assign(socket, report: slow_report())}
  end

  def handle_event("add", _params, socket) do
    {:noreply, update(socket, :count, &(&1 + 1))}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p>Count: {@count}</p>
    <p>Report: {@report}</p>
    """
  end
end

defmodule ShopWeb.ReportPages.TaskPage do
  use ShopWeb, :live_view

  import ShopWeb.ReportPages

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, count: 0, report: "none")}
  end

  @impl true
  def handle_event("load", _params, socket) do
    {:noreply,
     socket
     |> assign(report: "loading")
     |> start_async(:report, fn -> slow_report() end)}
  end

  def handle_event("add", _params, socket) do
    {:noreply, update(socket, :count, &(&1 + 1))}
  end

  @impl true
  def handle_async(:report, {:ok, report}, socket) do
    {:noreply, assign(socket, report: report)}
  end

  @impl true
  def render(assigns) do
    ~H"""
    <p>Count: {@count}</p>
    <p>Report: {@report}</p>
    """
  end
end
