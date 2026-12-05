defmodule ShopWeb.SupplierHTML do
  use ShopWeb, :html

  embed_templates "supplier_html/*"

  @doc """
  Renders a supplier form.

  The form is defined in the template at
  supplier_html/supplier_form.html.heex
  """
  attr :changeset, Ecto.Changeset, required: true
  attr :action, :string, required: true
  attr :return_to, :string, default: nil

  def supplier_form(assigns)
end
