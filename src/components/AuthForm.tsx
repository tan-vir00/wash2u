'use client';
import Link from 'next/link';
import { ActionForm, FieldError, Submit } from './Form';
import { login, register } from '@/app/actions/auth';

export function AuthForm({ mode, next }: { mode: 'login' | 'register'; next?: string }) {
  const reg = mode === 'register';
  return (
    <ActionForm action={reg ? register : login} className="card space-y-4 p-6 sm:p-8">
      {(s) => (<>
        <input type="hidden" name="next" value={next ?? ''} />
        {reg && <div><label className="label" htmlFor="full_name">Full name</label><input id="full_name" name="full_name" autoComplete="name" className="input" /><FieldError s={s} name="full_name" /></div>}
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" className="input" /><FieldError s={s} name="email" /></div>
        {reg && <div><label className="label" htmlFor="phone">Mobile number</label><input id="phone" name="phone" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" className="input" /><FieldError s={s} name="phone" /></div>}
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={reg ? 'new-password' : 'current-password'} className="input" /><FieldError s={s} name="password" /></div>
        <Submit className="btn-primary w-full">{reg ? 'Create account' : 'Log in'}</Submit>
        <p className="text-center text-sm text-muted">{reg ? 'Already have an account?' : 'New to Wash2You?'} <Link className="font-semibold text-teal" href={reg ? '/login' : '/register'}>{reg ? 'Log in' : 'Create an account'}</Link></p>
      </>)}
    </ActionForm>
  );
}
