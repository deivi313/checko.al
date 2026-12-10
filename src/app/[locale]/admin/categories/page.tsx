import { deleteCategoryAction, saveCategoryAction } from '@/actions/admin';
import { requireAdmin } from '@/lib/auth/dal';
import { listCategoriesAdmin } from '@/lib/services/admin';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { ConfirmButton } from '@/components/ConfirmButton';
import { ActionForm, CheckField, Field, FormMessage, SubmitButton } from '@/components/forms';

export default async function AdminCategories({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const categories = await listCategoriesAdmin();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Categories</h1>
      <AdminFlash sp={await searchParams} />

      <section className="card p-5">
        <h2 className="mb-3 font-semibold">New category</h2>
        <ActionForm action={saveCategoryAction}>
          <FormMessage />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="nameEn" label="Name (English)" required maxLength={120} />
            <Field name="nameSq" label="Name (Shqip, optional)" maxLength={120} />
            <Field name="nameIt" label="Name (Italiano, optional)" maxLength={120} />
          </div>
          <div className="flex flex-wrap items-end gap-6">
            <div className="w-32"><Field name="sortOrder" label="Order" inputMode="numeric" defaultValue="0" /></div>
            <CheckField name="isActive" label="Visible" defaultChecked />
            <SubmitButton pendingText="Saving…">Create category</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <ul className="space-y-2">
        {categories.length === 0 && <li className="text-neutral-600">No categories yet.</li>}
        {categories.map((c) => (
          <li key={c.id} className="card">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3">
                <span className="font-medium">{c.nameEn} <span className="text-sm font-normal text-neutral-600">· {c.productCount} products{!c.isActive && ' · hidden'}</span></span>
                <span className="text-sm underline">Edit</span>
              </summary>
              <div className="space-y-4 border-t border-black p-4">
                <ActionForm action={saveCategoryAction}>
                  <FormMessage />
                  <input type="hidden" name="id" value={c.id} />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field name="nameEn" label="Name (English)" required defaultValue={c.nameEn ?? ''} maxLength={120} />
                    <Field name="nameSq" label="Name (Shqip)" defaultValue={c.nameSq ?? ''} maxLength={120} />
                    <Field name="nameIt" label="Name (Italiano)" defaultValue={c.nameIt ?? ''} maxLength={120} />
                  </div>
                  <div className="flex flex-wrap items-end gap-6">
                    <div className="w-32"><Field name="sortOrder" label="Order" inputMode="numeric" defaultValue={String(c.sortOrder)} /></div>
                    <CheckField name="isActive" label="Visible" defaultChecked={c.isActive} />
                    <SubmitButton pendingText="Saving…">Save</SubmitButton>
                  </div>
                </ActionForm>
                <form action={deleteCategoryAction}><input type="hidden" name="id" value={c.id} /><ConfirmButton message="Delete this category?">Delete category</ConfirmButton></form>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
