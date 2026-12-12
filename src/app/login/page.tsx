import { AccessPage } from '@/components/access-page';
import { isAccountRole } from '@/lib/auth/model';

export default async function Login({ searchParams }: { searchParams: Promise<{ role?: string; changed?: string; registered?: string; deleted?: string; next?: string }> }) {
  const { role, changed, registered, deleted, next } = await searchParams;
  return <AccessPage loginRole={isAccountRole(role) ? role : undefined} next={next} changed={changed === '1'} registered={registered === '1'} deleted={deleted === '1'} />;
}
