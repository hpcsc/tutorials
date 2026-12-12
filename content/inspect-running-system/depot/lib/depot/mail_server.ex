defmodule Depot.MailServer do
  @reply_time 20

  def send_email(_parcel_id, _text) do
    Process.sleep(@reply_time)
    :ok
  end
end
