defmodule ShopWeb.GreetingTest do
  use ExUnit.Case, async: true

  import ShopWeb.Greeting

  test "the compiled template keeps the static parts apart from the dynamic parts" do
    rendered = greeting(%{name: "Ann"})

    assert rendered.static == ["<p phx-r>Hello ", "</p>"]
    assert rendered.dynamic.(false) == ["Ann"]
    assert Phoenix.HTML.Safe.to_iodata(rendered) == ["<p phx-r>Hello ", "Ann", "</p>"]
  end

  test "a dynamic value is escaped" do
    html =
      %{name: ~s[<script>alert("x")</script>]}
      |> greeting()
      |> Phoenix.HTML.Safe.to_iodata()
      |> IO.iodata_to_binary()

    assert html == "<p phx-r>Hello &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>"
  end

  test "a missing assign raises when the template renders, not when the function returns" do
    rendered = greeting(%{})

    assert %Phoenix.LiveView.Rendered{} = rendered
    assert_raise KeyError, fn -> Phoenix.HTML.Safe.to_iodata(rendered) end
  end
end
