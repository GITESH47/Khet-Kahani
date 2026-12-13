import { redirect } from 'next/navigation';

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ changed?: string }> }) {
  const { changed } = await searchParams;
  redirect(`/login?role=admin${changed === '1' ? '&changed=1' : ''}`);
}
