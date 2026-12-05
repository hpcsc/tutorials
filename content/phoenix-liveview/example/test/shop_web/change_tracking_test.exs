defmodule ShopWeb.ChangeTrackingTest do
  use ExUnit.Case, async: true

  alias Phoenix.LiveView.Rendered
  alias ShopWeb.TrackingExamples

  defp render_holes(template, changed) do
    assigns = %{
      __changed__: Map.new(changed, &{&1, true}),
      product: "Green tea",
      stock: 2,
      price: 3
    }

    %Rendered{dynamic: dynamic} = template.(assigns)

    Enum.map(dynamic.(true), fn
      nil -> nil
      %Rendered{} -> :component
      iodata -> IO.iodata_to_binary(iodata)
    end)
  end

  test "a change of @stock renders only the holes that read @stock, or all of assigns" do
    assert render_holes(&TrackingExamples.price_tag/1, [:stock]) ==
             [nil, "2", "6", nil, "Green tea (2)", :component, :component]
  end

  test "a change of @price renders only the holes that read @price, or all of assigns" do
    assert render_holes(&TrackingExamples.price_tag/1, [:price]) ==
             [nil, nil, "6", "$3", "Green tea (2)", nil, :component]
  end

  test "a change of @product renders only the holes that read @product, or all of assigns" do
    assert render_holes(&TrackingExamples.price_tag/1, [:product]) ==
             ["Green tea", nil, nil, nil, "Green tea (2)", nil, :component]
  end

  test "a variable in the template renders again on each change" do
    assert render_holes(&TrackingExamples.price_tag_with_variable/1, [:product]) ==
             ["Green tea", "6"]
  end

  test "a template part that reads nothing that changed is nil" do
    assert render_holes(&TrackingExamples.price_tag/1, []) ==
             [nil, nil, nil, nil, "Green tea (2)", nil, :component]
  end
end
