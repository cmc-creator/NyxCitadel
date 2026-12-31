'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ShieldCheck, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Administrator',
  COMPLIANCE_OFFICER: 'Compliance Officer',
  RISK_MANAGER: 'Risk Manager',
  EM_COORDINATOR: 'EM Coordinator',
  QUALITY: 'Quality / PI Staff',
  EDUCATION: 'Staff Education',
  STAFF: 'General Staff',
  READ_ONLY: 'Read Only',
};

export default function InviteAcceptPage() {
  const params = useParams();
  const router = useRouter();
  const token = String(params?.token ?? '');

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<{ email: string; role: string; facilityName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/invites/accept?token=${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error ?? 'This invite link is invalid or has expired.');
        } else {
          setInvite(data);
        }
      } catch {
        if (!cancelled) setError('Could not check this invite link. Try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/invites/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, name, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not accept this invite.');
        setSubmitting(false);
        return;
      }
      setDone(true);
      setTimeout(() => router.push('/login'), 1200);
    } catch {
      setError('Could not accept this invite. Try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-2 mb-1">
          <ShieldCheck className="w-6 h-6 text-amber-400" />
          <h1 className="text-xl font-extrabold tracking-tight">NyxCitadel invite</h1>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking your invite link...
          </div>
        )}

        {!loading && error && !invite && (
          <div className="py-6">
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Ask your facility admin to send a fresh invite link.
            </p>
          </div>
        )}

        {!loading && invite && !done && (
          <>
            <p className="text-sm text-muted-foreground">
              You are invited to join <strong className="text-foreground">{invite.facilityName}</strong> as{' '}
              <strong className="text-foreground">{ROLE_LABELS[invite.role] ?? invite.role}</strong>.
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Your account email will be <strong className="text-foreground">{invite.email}</strong>.
            </p>

            <div className="space-y-4 mt-6">
              <div>
                <label className="block text-sm font-medium mb-1.5" htmlFor="invite-name">Your name</label>
                <input
                  id="invite-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm min-h-[44px]"
                  placeholder="First and last name"
                  autoComplete="name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5" htmlFor="invite-password">Choose a password</label>
                <input
                  id="invite-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm min-h-[44px]"
                  placeholder="At least 10 characters"
                  autoComplete="new-password"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                onClick={submit}
                disabled={submitting || !name.trim() || password.length < 10}
                className="w-full min-h-[48px] rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {submitting ? 'Creating your account...' : 'Accept invite and create account'}
              </button>
            </div>
          </>
        )}

        {done && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 mt-6">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>Your account is ready. Taking you to sign in...</span>
          </div>
        )}
      </div>
    </div>
  );
}
