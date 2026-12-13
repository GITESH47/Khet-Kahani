import { notFound } from 'next/navigation';
import { AccessPage } from '@/components/access-page';
import { isSignupRole } from '@/lib/auth/model';

export default async function RegisterPage({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!isSignupRole(role)) notFound();
  return <AccessPage role={role} />;
}
