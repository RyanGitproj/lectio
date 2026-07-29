'use client';
import { useActionState, useState } from 'react';
import { signIn, signUp } from '@/app/actions/auth.actions';
import { Button } from '@/components/ui/button';
import { ErrorText, Input, Label } from '@/components/ui/field';
import type { ActionResult } from '@/app/actions/result';

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [state, submit, pending] = useActionState<ActionResult<void> | null, FormData>(
    mode === 'signin' ? signIn : signUp,
    null,
  );

  const fieldError = (name: string) =>
    state && !state.ok ? state.fields?.[name] : undefined;

  return (
    <form action={submit} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}

      <div>
        <Label htmlFor="email">Adresse e-mail</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="mt-1.5"
        />
        {fieldError('email') && <ErrorText>{fieldError('email')}</ErrorText>}
      </div>

      <div>
        <Label htmlFor="password">Mot de passe</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          required
          minLength={8}
          className="mt-1.5"
        />
        {fieldError('password') && <ErrorText>{fieldError('password')}</ErrorText>}
      </div>

      {state && !state.ok && !state.fields && <ErrorText>{state.error}</ErrorText>}

      <Button type="submit" variant="primary" disabled={pending} className="mt-2">
        {pending ? '…' : mode === 'signin' ? 'Se connecter' : 'Créer le compte'}
      </Button>

      <button
        type="button"
        onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
        className="text-[13px] text-paper-600 transition-colors hover:text-paper-200"
      >
        {mode === 'signin' ? 'Créer un compte' : "J'ai déjà un compte"}
      </button>
    </form>
  );
}
