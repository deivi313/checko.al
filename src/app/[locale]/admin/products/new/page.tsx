import { Link } from '@/i18n/navigation';
import { requireAdmin } from '@/lib/auth/dal';
import { listBrandsAdmin, listCategoriesAdmin } from '@/lib/services/admin';
import { ProductForm } from '@/components/admin/ProductForm';

export default async function NewProductPage() {
  await requireAdmin();
  const [categories, brands] = await Promise.all([listCategoriesAdmin(), listBrandsAdmin()]);
  const noRefs = categories.length === 0 || brands.length === 0;
  return (
    <div className="space-y-4">
      <Link href="/admin/products" className="text-sm underline">← Products</Link>
      <h1 className="text-2xl font-bold">Add product</h1>
      {noRefs ? (
        <p className="alert alert-error">Create at least one <Link href="/admin/categories" className="underline">category</Link> and one <Link href="/admin/brands" className="underline">brand</Link> first.</p>
      ) : (
        <ProductForm categories={categories.map((c) => ({ id: c.id, name: c.nameEn ?? `#${c.id}` }))} brands={brands} />
      )}
    </div>
  );
}
