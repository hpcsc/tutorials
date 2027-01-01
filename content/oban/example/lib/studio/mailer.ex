defmodule Studio.Mailer do
  alias Studio.{Email, Repo}

  def deliver(to, subject) do
    case Application.get_env(:studio, :mail_server, :up) do
      :up -> Repo.insert(%Email{to: to, subject: subject})
      :down -> {:error, :mail_server_down}
    end
  end
end
