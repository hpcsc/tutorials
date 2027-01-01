defmodule Library.TinyBook do
  def execute(:available, {:lend, member}), do: {:lent, member}
  def execute({:lent_to, _member}, {:lend, _other}), do: {:error, :book_already_lent}

  def apply(_state, {:added, _title}), do: :available
  def apply(_state, {:lent, member}), do: {:lent_to, member}
  def apply(_state, {:returned, _member}), do: :available
end
