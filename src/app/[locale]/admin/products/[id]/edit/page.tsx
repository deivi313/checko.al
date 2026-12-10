import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { requireAdmin } from '@/lib/auth/dal';
import { getProductForEdit, listBrandsAdmin, listCategoriesAdmin } from '@/lib/services/admin';
import { ProductForm } from '@/components/admin/ProductForm';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  const [product, categories, brands] = await Promise.all([getProductForEdit(Number(id)), listCategoriesAdmin(), listBrandsAdmin()]);
  if (!product) notFound();
  return (
    <div className="space-y-4">
      <Link href="/admin/products" className="text-sm underline">← Products</Link>
      <h1 className="text-2xl font-bold">Edit product #{product.id}</h1>
      <ProductForm categories={categories.map((c) => ({ id: c.id, name: c.nameEn ?? `#${c.id}` }))} brands={brands} product={product} />
    </div>
  );
}
