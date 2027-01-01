defmodule Studio.Workers.SendWelcome do
  use Oban.Worker, queue: :mailers

  @impl Oban.Worker
  def perform(%Oban.Job{args: %{"email" => email}}) do
    Studio.Mailer.deliver(email, "Welcome to the studio")
  end
end
