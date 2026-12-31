'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  HardHat, CheckCircle2, AlertTriangle, Camera, ChevronLeft, ChevronRight,
  Loader2, X, MinusCircle, ListChecks,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// Field rounding: built for a phone in one hand.
// One check at a time, large tap targets, a photo can be attached to any
// check, and submitting writes a real EOC round plus a real deficiency for
// every failed check. Nothing here is pre-scored: every check starts
// unmarked and the inspector makes the call.
// ─────────────────────────────────────────────────────────────────────────────

type CheckStatus = 'unmarked' | 'passed' | 'failed' | 'na';
type Severity = 'OBSERVATION' | 'LOW' | 'MEDIUM' | 'HIGH' | 'IMMEDIATE_JEOPARDY';
type DefCategory = 'LIGATURE_RISK' | 'LIFE_SAFETY' | 'FIRE_SAFETY' | 'INFECTION_CONTROL' | 'SECURITY' | 'UTILITIES' | 'PATIENT_SAFETY' | 'OTHER';

interface CheckItem {
  id: string;
  item: string;
  category: string;
  defCategory: DefCategory;
}

interface CheckResult extends CheckItem {
  status: CheckStatus;
  severity: Severity;
  note: string;
  photoUrl: string | null;
  photoName: string | null;
  uploading: boolean;
}

const LIGATURE_CHECKS: CheckItem[] = [
  { id: 'lig-1', item: 'Door top sensor and anti-ligature hinge integrity', category: 'Ligature Safety', defCategory: 'LIGATURE_RISK' },
  { id: 'lig-2', item: 'Shower head and towel hook breakaway load', category: 'Ligature Safety', defCategory: 'LIGATURE_RISK' },
  { id: 'lig-3', item: 'Sprinkler head and ceiling fixture recesses flush, no gaps', category: 'Ligature Safety', defCategory: 'LIGATURE_RISK' },
  { id: 'lig-4', item: 'Tamper-proof screws on window guards and HVAC grilles', category: 'Ligature Safety', defCategory: 'LIGATURE_RISK' },
  { id: 'lig-5', item: 'Bed frame, closet, and bathroom fixtures free of anchor points', category: 'Ligature Safety', defCategory: 'LIGATURE_RISK' },
  { id: 'lig-6', item: 'Curtain tracks and shower curtains are breakaway type', category: 'Ligature Safety', defCategory: 'LIGATURE_RISK' },
];

const GENERAL_CHECKS: CheckItem[] = [
  { id: 'gen-1', item: 'Exit signs lit and egress paths clear', category: 'Life Safety', defCategory: 'LIFE_SAFETY' },
  { id: 'gen-2', item: 'Fire extinguisher present, tagged, and in date', category: 'Fire Safety', defCategory: 'FIRE_SAFETY' },
  { id: 'gen-3', item: 'Hand hygiene dispensers full and working', category: 'Infection Control', defCategory: 'INFECTION_CONTROL' },
  { id: 'gen-4', item: 'Corridors and stairwells free of stored items', category: 'Life Safety', defCategory: 'LIFE_SAFETY' },
  { id: 'gen-5', item: 'Emergency lighting and exit doors operate correctly', category: 'Life Safety', defCategory: 'LIFE_SAFETY' },
  { id: 'gen-6', item: 'Sharps containers not overfilled, biohazard bags stocked', category: 'Infection Control', defCategory: 'INFECTION_CONTROL' },
];

const ROUND_TYPES = [
  { value: 'LIGATURE_RISK', label: 'Ligature Risk Round' },
  { value: 'LIFE_SAFETY_GENERAL', label: 'Life Safety / General EOC' },
  { value: 'FIRE_SAFETY', label: 'Fire Safety Round' },
  { value: 'INFECTION_CONTROL', label: 'Infection Control Round' },
  { value: 'SECURITY', label: 'Security Round' },
  { value: 'PATIENT_ENVIRONMENT', label: 'Patient Environment Round' },
] as const;

const SEVERITIES: { value: Severity; label: string }[] = [
  { value: 'OBSERVATION', label: 'Observation' },
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'IMMEDIATE_JEOPARDY', label: 'Immediate Jeopardy' },
];

export default function FieldRoundingPage() {
  const [phase, setPhase] = useState<'setup' | 'checks' | 'review' | 'done'>('setup');
  const [roundType, setRoundType] = useState<string>('LIGATURE_RISK');
  const [unit, setUnit] = useState('');
  const [room, setRoom] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [conductedDate, setConductedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [results, setResults] = useState<CheckResult[]>([]);
  const [index, setIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedRoundNumber, setSavedRoundNumber] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const checklist = useMemo(
    () => (roundType === 'LIGATURE_RISK' ? [...LIGATURE_CHECKS, ...GENERAL_CHECKS.slice(2, 4)] : GENERAL_CHECKS),
    [roundType],
  );

  const current = results[index];
  const markedCount = results.filter((r) => r.status !== 'unmarked').length;
  const failCount = results.filter((r) => r.status === 'failed').length;
  const passCount = results.filter((r) => r.status === 'passed').length;

  const startRound = () => {
    setResults(checklist.map((c) => ({ ...c, status: 'unmarked', severity: 'MEDIUM', note: '', photoUrl: null, photoName: null, uploading: false })));
    setIndex(0);
    setSubmitError(null);
    setPhase('checks');
  };

  const updateCurrent = (patch: Partial<CheckResult>) => {
    setResults((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const handlePhoto = async (file: File | null) => {
    if (!file || !current) return;
    updateCurrent({ uploading: true });
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('path', 'eoc-rounds');
      const res = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Upload failed');
      updateCurrent({ photoUrl: data.url, photoName: data.name ?? file.name, uploading: false });
    } catch {
      updateCurrent({ uploading: false });
      setSubmitError('Photo upload failed. Check your connection and try again, or continue without a photo.');
    }
  };

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const roundRes = await fetch('/api/eoc/rounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roundType,
          conductedDate: new Date(conductedDate).toISOString(),
          conductedBy: inspectorName.trim(),
          areasInspected: [unit.trim(), room.trim()].filter(Boolean),
          summary: `Field round from the rounding tool: ${passCount} passed, ${failCount} failed, ${results.length - markedCount} unmarked of ${results.length} checks.`,
        }),
      });
      const round = await roundRes.json().catch(() => ({}));
      if (!roundRes.ok) throw new Error(round.error ?? 'Could not save the round.');

      // Failed checks become real deficiencies, with their photo evidence.
      for (const r of results.filter((x) => x.status === 'failed')) {
        const defRes = await fetch('/api/eoc/deficiencies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roundId: round.id,
            location: room.trim() || unit.trim() || 'See round areas',
            unit: unit.trim() || null,
            description: r.note.trim() ? `${r.item} - ${r.note.trim()}` : r.item,
            category: r.defCategory,
            severity: r.severity,
            notes: r.note.trim() || null,
            photoUrls: r.photoUrl ? [r.photoUrl] : [],
          }),
        });
        const def = await defRes.json().catch(() => ({}));
        if (!defRes.ok) throw new Error(def.error ?? 'Could not save a deficiency.');
        if (r.photoUrl) {
          await fetch('/api/attachments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: `Photo evidence - ${r.item}`,
              kind: 'IMAGE',
              fileName: r.photoName ?? 'round-photo.jpg',
              fileUrl: r.photoUrl,
              sourceType: 'EOC_DEFICIENCY',
              sourceId: def.id,
              sourceLabel: def.defNumber ?? 'Deficiency',
              category: 'PHOTO',
              isEvidence: true,
            }),
          }).catch(() => undefined);
        }
      }

      // Photos on passed or N/A checks belong to the round as evidence.
      for (const r of results.filter((x) => x.status !== 'failed' && x.photoUrl)) {
        await fetch('/api/attachments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `Photo evidence - ${r.item}`,
            kind: 'IMAGE',
            fileName: r.photoName ?? 'round-photo.jpg',
            fileUrl: r.photoUrl,
            sourceType: 'EOC_ROUND',
            sourceId: round.id,
            sourceLabel: round.roundNumber ?? 'EOC Round',
            category: 'PHOTO',
            isEvidence: true,
          }),
        }).catch(() => undefined);
      }

      await fetch(`/api/eoc/rounds/${round.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'COMPLETED',
          totalItems: results.length,
          openItems: failCount,
        }),
      });

      setSavedRoundNumber(round.roundNumber ?? null);
      setPhase('done');
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save the round. Your answers are still on this screen - try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-5 py-2 px-1 overflow-x-hidden">
      <div className="border-b border-border pb-4">
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          Field Rounding
        </span>
        <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2 mt-2 break-words">
          <HardHat className="w-6 h-6 text-amber-400 flex-shrink-0" /> EOC and Ligature Rounding
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          One check at a time, made for a phone in the field. Failed checks become real
          deficiencies, and photos attach as evidence.
        </p>
      </div>

      {submitError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{submitError}</span>
        </div>
      )}

      {phase === 'setup' && (
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" htmlFor="round-type">Round type</label>
            <select
              id="round-type"
              value={roundType}
              onChange={(e) => setRoundType(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base min-h-[52px]"
            >
              {ROUND_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" htmlFor="round-unit">Unit or area</label>
            <input
              id="round-unit"
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Unit 1 (Acute Psych)"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base min-h-[52px]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" htmlFor="round-room">Room or location</label>
            <input
              id="round-room"
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Room 104"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base min-h-[52px]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" htmlFor="round-inspector">Inspector name</label>
            <input
              id="round-inspector"
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base min-h-[52px]"
              autoComplete="name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" htmlFor="round-date">Date</label>
            <input
              id="round-date"
              type="date"
              value={conductedDate}
              onChange={(e) => setConductedDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base min-h-[52px]"
            />
          </div>
          <button
            onClick={startRound}
            disabled={!inspectorName.trim() || !unit.trim()}
            className="w-full min-h-[56px] rounded-xl bg-amber-500 text-black text-base font-bold hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Start round - {checklist.length} checks
          </button>
          {(!inspectorName.trim() || !unit.trim()) && (
            <p className="text-xs text-muted-foreground">Add the unit and your name to start.</p>
          )}
        </div>
      )}

      {phase === 'checks' && current && (
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
              <span>Check {index + 1} of {results.length}</span>
              <span>{markedCount} marked - {failCount} failed</span>
            </div>
            <div className="h-2.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all"
                style={{ width: `${Math.round(((index) / results.length) * 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-amber-400">{current.category}</span>
              <h2 className="text-lg font-bold leading-snug break-words mt-1">{current.item}</h2>
              <p className="text-xs text-muted-foreground mt-1">{unit}{room ? ` - ${room}` : ''}</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => updateCurrent({ status: 'passed' })}
                className={cn(
                  'min-h-[64px] rounded-xl border text-base font-bold flex flex-col items-center justify-center gap-1 transition-colors',
                  current.status === 'passed'
                    ? 'bg-emerald-500 text-white border-emerald-500'
                    : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10',
                )}
              >
                <CheckCircle2 className="w-5 h-5" /> Pass
              </button>
              <button
                onClick={() => updateCurrent({ status: 'failed' })}
                className={cn(
                  'min-h-[64px] rounded-xl border text-base font-bold flex flex-col items-center justify-center gap-1 transition-colors',
                  current.status === 'failed'
                    ? 'bg-red-500 text-white border-red-500'
                    : 'border-red-500/40 text-red-300 hover:bg-red-500/10',
                )}
              >
                <AlertTriangle className="w-5 h-5" /> Fail
              </button>
              <button
                onClick={() => updateCurrent({ status: 'na' })}
                className={cn(
                  'min-h-[64px] rounded-xl border text-base font-bold flex flex-col items-center justify-center gap-1 transition-colors',
                  current.status === 'na'
                    ? 'bg-slate-500 text-white border-slate-500'
                    : 'border-border text-muted-foreground hover:bg-muted/40',
                )}
              >
                <MinusCircle className="w-5 h-5" /> N/A
              </button>
            </div>

            {current.status === 'failed' && (
              <div className="space-y-3">
                <div>
                  <span className="block text-sm font-medium mb-1.5">Severity</span>
                  <div className="flex flex-wrap gap-2">
                    {SEVERITIES.map((s) => (
                      <button
                        key={s.value}
                        onClick={() => updateCurrent({ severity: s.value })}
                        className={cn(
                          'min-h-[44px] px-3.5 rounded-full border text-sm font-medium transition-colors',
                          current.severity === s.value
                            ? 'bg-red-500 text-white border-red-500'
                            : 'border-border text-muted-foreground',
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5" htmlFor="fail-note">What did you find?</label>
                  <textarea
                    id="fail-note"
                    value={current.note}
                    onChange={(e) => updateCurrent({ note: e.target.value })}
                    rows={3}
                    placeholder="Describe the deficiency"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base"
                  />
                </div>
              </div>
            )}

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => { handlePhoto(e.target.files?.[0] ?? null); e.target.value = ''; }}
              />
              {current.photoUrl ? (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={current.photoUrl} alt="Evidence for this check" className="w-16 h-16 rounded-lg object-cover flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{current.photoName ?? 'Photo attached'}</p>
                    <p className="text-xs text-muted-foreground">Saved as evidence with this round</p>
                  </div>
                  <button
                    onClick={() => updateCurrent({ photoUrl: null, photoName: null })}
                    className="p-2 rounded-lg text-muted-foreground hover:text-foreground min-w-[44px] min-h-[44px] flex items-center justify-center"
                    aria-label="Remove photo"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={current.uploading}
                  className="w-full min-h-[52px] rounded-xl border border-dashed border-border text-sm font-medium flex items-center justify-center gap-2 hover:bg-muted/30 disabled:opacity-50"
                >
                  {current.uploading
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading photo...</>
                    : <><Camera className="w-4 h-4" /> Add photo evidence</>}
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => (index === 0 ? setPhase('setup') : setIndex(index - 1))}
              className="flex-1 min-h-[52px] rounded-xl border border-border text-sm font-bold flex items-center justify-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            {index < results.length - 1 ? (
              <button
                onClick={() => setIndex(index + 1)}
                disabled={current.status === 'unmarked'}
                className="flex-1 min-h-[52px] rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 disabled:opacity-50 flex items-center justify-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setPhase('review')}
                disabled={current.status === 'unmarked'}
                className="flex-1 min-h-[52px] rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 disabled:opacity-50 flex items-center justify-center gap-1"
              >
                Review <ListChecks className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {phase === 'review' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h2 className="font-bold text-lg">Review this round</h2>
            <p className="text-sm text-muted-foreground">
              {unit}{room ? ` - ${room}` : ''} - {passCount} passed, {failCount} failed,{' '}
              {results.filter((r) => r.status === 'na').length} not applicable,{' '}
              {results.length - markedCount} unmarked.
            </p>
            {results.filter((r) => r.status === 'failed').map((r) => (
              <div key={r.id} className="rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3">
                <p className="text-sm font-medium break-words">{r.item}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Becomes a deficiency - severity {SEVERITIES.find((s) => s.value === r.severity)?.label}
                  {r.photoUrl ? ' - photo attached' : ''}
                </p>
                {r.note && <p className="text-sm mt-1 break-words">{r.note}</p>}
              </div>
            ))}
            {failCount === 0 && (
              <p className="text-sm text-muted-foreground">No failed checks. No deficiencies will be created.</p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setPhase('checks'); setIndex(results.length - 1); }}
              className="flex-1 min-h-[52px] rounded-xl border border-border text-sm font-bold"
            >
              Back to checks
            </button>
            <button
              onClick={submit}
              disabled={submitting}
              className="flex-1 min-h-[52px] rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : 'Submit round'}
            </button>
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 space-y-3 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <h2 className="font-bold text-lg">Round saved{savedRoundNumber ? ` - ${savedRoundNumber}` : ''}</h2>
          <p className="text-sm text-muted-foreground">
            {failCount > 0
              ? `${failCount} deficienc${failCount === 1 ? 'y is' : 'ies are'} now open with your notes and photos attached.`
              : 'No deficiencies came out of this round.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <Link href="/eoc/rounds" className="min-h-[48px] px-5 rounded-xl bg-amber-500 text-black text-sm font-bold inline-flex items-center justify-center">
              View rounds
            </Link>
            <Link href="/eoc/deficiencies" className="min-h-[48px] px-5 rounded-xl border border-border text-sm font-medium inline-flex items-center justify-center">
              View deficiencies
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
