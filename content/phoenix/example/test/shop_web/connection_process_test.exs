defmodule ShopWeb.ConnectionProcessTest do
  use ShopWeb.ConnCase, async: false

  import Shop.InventoryFixtures

  setup do
    server = start_supervised!({Bandit, plug: ShopWeb.Endpoint, port: 0, startup_log: false})
    {:ok, {_address, port}} = ThousandIsland.listener_info(server)
    test = self()

    :telemetry.attach(
      {__MODULE__, test},
      [:phoenix, :endpoint, :start],
      fn _event, _measurements, %{conn: conn}, _config ->
        send(test, {:request, conn.request_path, self()})
      end,
      nil
    )

    on_exit(fn -> :telemetry.detach({__MODULE__, test}) end)
    {:ok, port: port}
  end

  defp connect(port) do
    {:ok, socket} = :gen_tcp.connect(~c"localhost", port, [:binary, active: false])
    socket
  end

  defp get_page(socket, path) do
    :ok = :gen_tcp.send(socket, "GET #{path} HTTP/1.1\r\nhost: localhost\r\n\r\n")
    "HTTP/1.1 " <> <<status::binary-size(3)>> <> _rest = receive_response(socket, "")
    assert_receive {:request, ^path, pid}
    {String.to_integer(status), pid}
  end

  defp receive_response(socket, buffer) do
    {:ok, data} = :gen_tcp.recv(socket, 0, 2_000)
    buffer = buffer <> data

    with [head, body] <- String.split(buffer, "\r\n\r\n", parts: 2),
         [_, length] <- Regex.run(~r/content-length: (\d+)/, head),
         true <- byte_size(body) >= String.to_integer(length) do
      buffer
    else
      _ -> receive_response(socket, buffer)
    end
  end

  test "the requests of one connection run in one process", %{port: port} do
    supplier = supplier_fixture(name: "Acme")
    ann = connect(port)

    assert {200, pid} = get_page(ann, "/suppliers/#{supplier.id}")
    assert {200, ^pid} = get_page(ann, "/suppliers")
  end

  test "an exception ends the process of its connection only", %{port: port} do
    ann = connect(port)
    ben = connect(port)
    assert {200, ann_pid} = get_page(ann, "/suppliers")
    assert {200, ben_pid} = get_page(ben, "/suppliers")
    assert ann_pid != ben_pid

    monitor = Process.monitor(ann_pid)
    assert {404, ^ann_pid} = get_page(ann, "/suppliers/999999")
    assert_receive {:DOWN, ^monitor, :process, ^ann_pid, _reason}
    assert {:error, :closed} = :gen_tcp.recv(ann, 0, 1_000)

    assert {200, ^ben_pid} = get_page(ben, "/suppliers")
    assert {200, new_pid} = get_page(connect(port), "/suppliers")
    assert new_pid not in [ann_pid, ben_pid]
  end

  test "a path with no route keeps the connection open", %{port: port} do
    ann = connect(port)

    assert {404, pid} = get_page(ann, "/nope")
    assert {200, ^pid} = get_page(ann, "/suppliers")
  end
end
