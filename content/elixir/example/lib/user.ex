defmodule User do
  @enforce_keys [:email]
  defstruct [:email, name: "Anonymous", role: :member]

  def promote(%User{} = user), do: %{user | role: :admin}
end
