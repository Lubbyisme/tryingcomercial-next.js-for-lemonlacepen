import ProductForm from "@/components/admin/ProductForm";

export const dynamic = "force-dynamic";

export default function NewProductPage() {
  return (
    <section className="section admin-section">
      <div className="container admin-container">
        <ProductForm />
      </div>
    </section>
  );
}
