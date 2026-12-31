'use client';

import { useCallback, useEffect, useState } from 'react';
import { MailPlus, Loader2, Copy, Check, RefreshCw, XCircle, AlertCircle } from 'lucide-react';

// Team invites: create an invite by email and role, copy the invite link,
// resend, or revoke. Email sending for Citadel is currently off (parked),
// so the flow always shows the copyable link and says plainly when no
// email went out. It never claims an email was sent when it was not.

interface PendingInvite {
  email: string;
  role: string;
  token: string;
  expires: string;
}

const INVITE_ROLES = [
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'COMPLIANCE_OFFICER', label: 'Compliance Officer' },
  { value: 'RISK_MANAGER', label: 'Risk Manager' },
  { value: 'EM_COORDINATOR', label: 'EM Coordinator' },
  { value: 'QUALITY', label: 'Quality / PI Staff' },
  { value: 'EDUCATION', label: 'Staff Education' },
  { value: 'STAFF', label: 'General Staff' },
  { value: 'READ_ONLY', label: 'Read Only' },
];

export function InvitesSection() {
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [emailReady, setEmailReady] = useState<boolean>(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('STAFF');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastLink, setLastLink] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/users/invites');
      if (!res.ok) return;
      const data = await res.json();
      setInvites(Array.isArray(data.invites) ? data.invites : []);
      setEmailReady(!!data.emailReady);
    } catch { /* section stays empty on failure */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  const linkFor = (token: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${token}`;

  const copyLink = async (link: string, key: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
    } catch {
      setError('Copy failed. Long-press or right-click the link to copy it manually.');
    }
  };

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setLastLink(null);
    try {
      const res = await fetch('/api/users/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not create the invite.');
      } else {
        setLastLink(data.inviteLink);
        setNotice(data.emailNote);
        setEmail('');
        await load();
      }
    } catch {
      setError('Could not create the invite.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async (invite: PendingInvite) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/users/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: invite.email, role: invite.role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not resend the invite.');
      } else {
        setLastLink(data.inviteLink);
        setNotice(`Fresh invite link created for ${invite.email}. ${data.emailNote}`);
        await load();
      }
    } catch {
      setError('Could not resend the invite.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (invite: PendingInvite) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/users/invites?email=${encodeURIComponent(invite.email)}&role=${encodeURIComponent(invite.role)}`,
        { method: 'DELETE' },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not revoke the invite.');
      } else {
        setNotice(`Invite for ${invite.email} revoked. The link no longer works.`);
        await load();
      }
    } catch {
      setError('Could not revoke the invite.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-10">
      <h2 className="text-sm font-semibold text-muted-foreground mb-1 flex items-center gap-2">
        <MailPlus className="w-4 h-4" /> Team Invites
      </h2>
      <p className="text-xs text-muted-foreground/80 mb-3 max-w-2xl">
        Invite a new team member by email with a role. They set their own name and password from
        the invite link. Links expire in 7 days.
      </p>

      {!emailReady && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 mb-4 max-w-2xl">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>Email sending is off for Citadel right now. Invites will not be emailed - copy the invite link and send it to your team member yourself.</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 mb-4 max-w-2xl">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm mb-4 max-w-2xl">
          <p>{notice}</p>
          {lastLink && (
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <code className="text-xs bg-muted/40 rounded-lg px-2.5 py-2 break-all flex-1 min-w-[200px]">{lastLink}</code>
              <button
                onClick={() => copyLink(lastLink, 'new')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
              >
                {copied === 'new' ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy link</>}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="bg-card border border-border rounded-xl p-4 mb-4 max-w-2xl">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@facility.com"
            className="flex-1 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm min-h-[44px]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm min-h-[44px]"
          >
            {INVITE_ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          <button
            onClick={create}
            disabled={busy || !email.trim()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MailPlus className="w-4 h-4" />}
            Send invite
          </button>
        </div>
      </div>

      {invites.length > 0 && (
        <div className="bg-card border border-border rounded-xl overflow-hidden max-w-2xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xs font-semibold text-muted-foreground/70 px-4 py-3">Pending invite</th>
                <th className="text-left text-xs font-semibold text-muted-foreground/70 px-4 py-3">Role</th>
                <th className="text-left text-xs font-semibold text-muted-foreground/70 px-4 py-3">Expires</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {invites.map((inv) => {
                const link = linkFor(inv.token);
                return (
                  <tr key={inv.token}>
                    <td className="px-4 py-3 font-medium break-all">{inv.email}</td>
                    <td className="px-4 py-3 text-xs">{INVITE_ROLES.find((r) => r.value === inv.role)?.label ?? inv.role}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground/70">
                      {new Date(inv.expires).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => copyLink(link, inv.token)}
                          className="p-2 rounded hover:bg-accent text-muted-foreground/70 hover:text-teal-400 min-w-[40px] min-h-[40px] flex items-center justify-center"
                          title="Copy invite link"
                        >
                          {copied === inv.token ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => resend(inv)}
                          disabled={busy}
                          className="p-2 rounded hover:bg-accent text-muted-foreground/70 hover:text-teal-400 min-w-[40px] min-h-[40px] flex items-center justify-center disabled:opacity-50"
                          title="Resend (creates a fresh link)"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => revoke(inv)}
                          disabled={busy}
                          className="p-2 rounded hover:bg-red-500/10 text-muted-foreground/70 hover:text-red-400 min-w-[40px] min-h-[40px] flex items-center justify-center disabled:opacity-50"
                          title="Revoke invite"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
