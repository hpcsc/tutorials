defmodule Studio.Mailer do
  alias Studio.{Email, Repo}

  def deliver(to, subject), do: Repo.insert(%Email{to: to, subject: subject})
end
