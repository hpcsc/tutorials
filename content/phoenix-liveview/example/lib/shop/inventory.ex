defmodule Shop.Inventory do
  import Ecto.Query

  alias Shop.Inventory.Supplier
  alias Shop.Repo

  def subscribe(user_id) do
    Phoenix.PubSub.subscribe(Shop.PubSub, topic(user_id))
  end

  def list_suppliers(user_id, sort \\ :name) when sort in [:name, :email] do
    Supplier
    |> where(user_id: ^user_id)
    |> order_by(^sort)
    |> Repo.all()
  end

  def count_suppliers(user_id) do
    Supplier
    |> where(user_id: ^user_id)
    |> Repo.aggregate(:count)
  end

  def get_supplier!(user_id, id) do
    Repo.get_by!(Supplier, id: id, user_id: user_id)
  end

  def change_supplier(%Supplier{} = supplier, attrs \\ %{}) do
    Supplier.changeset(supplier, attrs)
  end

  def create_supplier(user_id, attrs) do
    changeset = Supplier.changeset(%Supplier{user_id: user_id}, attrs)

    with {:ok, supplier} <- Repo.insert(changeset) do
      broadcast(user_id, {:created, supplier})
      {:ok, supplier}
    end
  end

  def delete_supplier(user_id, %Supplier{user_id: user_id} = supplier) do
    with {:ok, supplier} <- Repo.delete(supplier) do
      broadcast(user_id, {:deleted, supplier})
      {:ok, supplier}
    end
  end

  defp broadcast(user_id, message) do
    Phoenix.PubSub.broadcast(Shop.PubSub, topic(user_id), message)
  end

  defp topic(user_id), do: "user:#{user_id}:suppliers"
end
