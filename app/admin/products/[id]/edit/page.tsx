import ProductForm from "@/components/admin/ProductForm";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EditProductPage({ params }: Props) {
  const { id } = await params;
  return (
    <section className="section admin-section">
      <div className="container admin-container">
        <ProductForm productId={decodeURIComponent(id)} />
      </div>
    </section>
  );
}
