defmodule ShopWeb.PlugInitModeTest do
  use ExUnit.Case, async: false

  defmodule KeyInInit do
    def init(_opts), do: Application.fetch_env!(:shop, :partner_api_key)
    def call(conn, key), do: Plug.Conn.assign(conn, :key, key)
  end

  defp compile_pipeline(name, init_mode) do
    quote do
      defmodule unquote(name) do
        use Plug.Builder, init_mode: unquote(init_mode)

        plug ShopWeb.PlugInitModeTest.KeyInInit
      end
    end
    |> Code.compile_quoted()
  end

  setup do
    on_exit(fn -> Application.put_env(:shop, :partner_api_key, "test-key") end)
  end

  test "with init_mode :compile, init/1 runs once, when the pipeline compiles" do
    compile_pipeline(CompileModePipeline, :compile)
    Application.put_env(:shop, :partner_api_key, "rotated-key")

    conn = CompileModePipeline.call(Plug.Test.conn(:get, "/"), [])

    assert conn.assigns.key == "test-key"
  end

  test "with init_mode :runtime, init/1 runs for each request" do
    compile_pipeline(RuntimeModePipeline, :runtime)
    Application.put_env(:shop, :partner_api_key, "rotated-key")

    conn = RuntimeModePipeline.call(Plug.Test.conn(:get, "/"), [])

    assert conn.assigns.key == "rotated-key"
  end

  test "dev.exs and test.exs set :runtime, so only production compiles init/1 into the code" do
    assert Phoenix.plug_init_mode() == :runtime
  end
end
