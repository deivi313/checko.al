import { saveProductAction } from '@/actions/admin';
import { ActionForm, CheckField, Field, FieldErrorText, FormMessage, SelectField, SubmitButton } from '@/components/forms';
import { ImageUpload } from '@/components/ImageUpload';

type Option = { id: number; name: string };
export type ProductFormValues = {
  id: number; titles: Record<'en' | 'sq' | 'it', string>; infos: Record<'en' | 'sq' | 'it', string>;
  brandId: number; categoryId: number; priceCents: number; quantity: number; weeklyDeal: boolean; isActive: boolean;
  imageUrl: string; imagePublicId: string;
};

export function ProductForm({ brands, categories, product }: { brands: Option[]; categories: Option[]; product?: ProductFormValues }) {
  const editing = Boolean(product);
  return (
    <ActionForm action={saveProductAction} className="card space-y-6 p-5">
      <FormMessage />
      {product && <input type="hidden" name="id" value={product.id} />}

      <div>
        <ImageUpload initialUrl={product?.imageUrl} initialPublicId={product?.imagePublicId} />
        <FieldErrorText name="image" />
      </div>

      <fieldset className="space-y-4">
        <legend className="mb-1 font-semibold">English (required)</legend>
        <Field name="titleEn" label="Title" required maxLength={200} defaultValue={product?.titles.en} />
        <Field name="infoEn" label="Info" rows={4} maxLength={5000} defaultValue={product?.infos.en} />
      </fieldset>
      <details className="border border-black p-4">
        <summary className="cursor-pointer font-semibold">Albanian and Italian (optional, falls back to English)</summary>
        <div className="mt-4 space-y-4">
          <Field name="titleSq" label="Title (Shqip)" maxLength={200} defaultValue={product?.titles.sq} />
          <Field name="infoSq" label="Info (Shqip)" rows={3} maxLength={5000} defaultValue={product?.infos.sq} />
          <Field name="titleIt" label="Title (Italiano)" maxLength={200} defaultValue={product?.titles.it} />
          <Field name="infoIt" label="Info (Italiano)" rows={3} maxLength={5000} defaultValue={product?.infos.it} />
        </div>
      </details>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="categoryId" label="Category" required placeholder="Select a category" defaultValue={product?.categoryId ?? ''} options={categories.map((c) => ({ value: c.id, label: c.name }))} />
        <SelectField name="brandId" label="Brand" required placeholder="Select a brand" defaultValue={product?.brandId ?? ''} options={brands.map((b) => ({ value: b.id, label: b.name }))} />
        <Field name="price" label="Price (ALL)" required inputMode="numeric" placeholder="500" defaultValue={product ? String(product.priceCents) : ''} hint="Enter the whole amount in Albanian lek." />
        {editing ? (
          <div>
            <p className="label">Stock</p>
            <p className="border border-neutral-300 bg-neutral-100 px-3 py-2 text-sm">{product!.quantity} <span className="text-neutral-600">(change it on the Inventory page so the movement is recorded)</span></p>
          </div>
        ) : (
          <Field name="quantity" label="Quantity" required inputMode="numeric" defaultValue="0" />
        )}
      </div>

      <div className="flex flex-wrap gap-6">
        <CheckField name="weeklyDeal" label="Weekly deal" defaultChecked={product?.weeklyDeal ?? false} />
        <CheckField name="isActive" label="Visible in the shop" defaultChecked={product?.isActive ?? true} />
      </div>
      <SubmitButton pendingText="Saving…">{editing ? 'Save changes' : 'Add product'}</SubmitButton>
    </ActionForm>
  );
}
