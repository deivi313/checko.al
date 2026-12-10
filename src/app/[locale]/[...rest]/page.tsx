import { notFound } from 'next/navigation';

// Any unknown URL below /en, /sq, /it ends here and renders the localized 404 page (with a real 404 status).
export default function CatchAll() {
  notFound();
}
