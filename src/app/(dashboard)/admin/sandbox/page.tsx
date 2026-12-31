'use client';

import { useCallback, useEffect, useState } from 'react';
import { FlaskConical, Loader2, Plus, Trash2, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';

interface SandboxFacility {
  id: string;
  name: string;
  createdAt: string;
  city: string | null;
  state: string | null;
  counts: {
    policies: number;
    calendarEvents: number;
    drills: number;
    eocRounds: number;
    deficiencies: number;
    caps: number;
    trainingRecords: number;
    users: number;
  };
}

export default function AdminSandboxPage() {
  const [sandboxes, setSandboxes] = useState<SandboxFacility[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/sandbox');
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        setError(data.error ?? 'Could not load the sandbox.');
        setSandboxes([]);
      } else {
        setSandboxes(Array.isArray(data) ? data : []);
      }
    } catch {
      setError('Could not load the sandbox.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (working) return;
    setWorking(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/sandbox', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not create the sandbox.');
      } else {
        setNotice('Sample sandbox created. Its records are labeled Sample and live only inside the sandbox facility.');
        await load();
      }
    } catch {
      setError('Could not create the sandbox.');
    } finally {
      setWorking(false);
    }
  };

  const remove = async (id: string) => {
    if (working) return;
    setWorking(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/sandbox?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not delete the sandbox.');
      } else {
        setNotice('Sandbox deleted, along with every record inside it. No real facility was touched.');
        setConfirmDeleteId(null);
        await load();
      }
    } catch {
      setError('Could not delete the sandbox.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2 px-1">
      <div className="border-b border-border pb-5">
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
            Sample data, isolated
          </span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-amber-400" /> Prospect Sandbox
        </h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          A separate sample facility a prospect can explore. Sample records live only inside the
          sandbox, carry the Sample label everywhere, and never count toward your real facility.
          Creating or deleting a sandbox never touches real data.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{notice}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      )}

      {!loading && sandboxes.length === 0 && (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            No sandbox exists for this account yet. Create one when you want a prospect to see
            NyxCitadel with sample content in it, without opening your real facility.
          </p>
          <button
            onClick={create}
            disabled={working}
            className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 disabled:opacity-50 transition-colors"
          >
            {working ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Create sample sandbox
          </button>
        </div>
      )}

      {!loading && sandboxes.map((s) => (
        <div key={s.id} className="rounded-2xl border border-amber-500/30 bg-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-bold break-words">{s.name}</h2>
              <p className="text-xs text-muted-foreground">
                Created {new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                {s.city ? ` - ${s.city}, ${s.state}` : ''}
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              SAMPLE
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {[
              ['Policies', s.counts.policies],
              ['Calendar events', s.counts.calendarEvents],
              ['Drills', s.counts.drills],
              ['EOC rounds', s.counts.eocRounds],
              ['Deficiencies', s.counts.deficiencies],
              ['Action plans', s.counts.caps],
              ['Training records', s.counts.trainingRecords],
              ['Users', s.counts.users],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-xl border border-border bg-background px-2 py-3">
                <div className="text-xl font-extrabold">{value as number}</div>
                <div className="text-[11px] text-muted-foreground">{label as string}</div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
            <span>
              These counts describe the sandbox only. The sandbox is excluded from your real
              facility screens, readiness, and reports.
            </span>
          </div>

          {confirmDeleteId === s.id ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium">Delete this sandbox and all of its sample records?</span>
              <button
                onClick={() => remove(s.id)}
                disabled={working}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-500 disabled:opacity-50"
              >
                {working ? 'Deleting...' : 'Yes, delete the sandbox'}
              </button>
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[44px] px-4 rounded-xl border border-border text-sm font-medium"
              >
                Keep it
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDeleteId(s.id)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-red-500/40 text-red-300 text-sm font-medium hover:bg-red-500/10"
            >
              <Trash2 className="w-4 h-4" /> Delete sandbox
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
