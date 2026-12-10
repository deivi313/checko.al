import { deleteBrandAction, saveBrandAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { listBrandsAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { ConfirmButton } from '@/components/ConfirmButton';
import { ActionForm, Field, FieldErrorText, FormMessage, SubmitButton } from '@/components/forms';
import { ImageUpload } from '@/components/ImageUpload';

export default async function AdminBrands({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const brands = await listBrandsAdmin();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Brands</h1>
      <AdminFlash sp={await searchParams} />
      <section className="card p-5">
        <h2 className="mb-3 font-semibold">New brand</h2>
        <ActionForm action={saveBrandAction} className="space-y-4">
          <div className="max-w-xl"><Field name="name" label="Brand name" required maxLength={120} /></div>
          <div><ImageUpload kind="brand" fit="contain" /><FieldErrorText name="image" /></div>
          <SubmitButton pendingText="Saving…">Create brand</SubmitButton>
          <div className="w-full"><FormMessage /></div>
        </ActionForm>
      </section>
      <ul className="space-y-2">
        {brands.length === 0 && <li className="text-neutral-600">No brands yet.</li>}
        {brands.map((b) => (
          <li key={b.id} className="card">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3">
                <span className="font-medium">{b.name} <span className="text-sm font-normal text-neutral-600">· {b.productCount} products</span></span>
                <span className="text-sm underline">Edit</span>
              </summary>
              <div className="space-y-4 border-t border-black p-4">
                <ActionForm action={saveBrandAction} className="space-y-4">
                  <input type="hidden" name="id" value={b.id} />
                  <div className="max-w-xl"><Field name="name" label="Brand name" required defaultValue={b.name} maxLength={120} /></div>
                  <div><ImageUpload kind="brand" fit="contain" initialUrl={b.logoUrl ?? ''} initialPublicId={b.logoPublicId ?? ''} /><FieldErrorText name="image" /></div>
                  <SubmitButton pendingText="Saving…">Save</SubmitButton>
                  <div className="w-full"><FormMessage /></div>
                </ActionForm>
                <form action={deleteBrandAction}><input type="hidden" name="id" value={b.id} /><ConfirmButton message="Delete this brand?">Delete brand</ConfirmButton></form>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
