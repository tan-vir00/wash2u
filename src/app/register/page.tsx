import type { Metadata } from 'next';
import { AuthForm } from '@/components/AuthForm';
import { ConfigNotice } from '@/components/ui';

export const metadata: Metadata = { title: 'Create account', robots: { index: false } };

export default function Page({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <div className="container-x section max-w-md">
      <h1 className="mb-6 text-3xl font-extrabold">Create your account</h1>
      <ConfigNotice />
      <AuthForm mode="register" next={searchParams.next} />
    </div>
  );
}
