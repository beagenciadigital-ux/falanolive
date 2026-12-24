import { redirect } from 'next/navigation';
export default async function S({ params }: { params: Promise<{ slug: string }> }) {
  redirect('/' + (await params).slug);
}
