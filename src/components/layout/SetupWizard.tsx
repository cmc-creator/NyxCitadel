'use client';

import { useCallback, useEffect, useState } from 'react';
import { X, CheckCircle, Building2, Users, FileText, ClipboardList, ChevronRight, Loader2, type LucideIcon } from 'lucide-react';
import Link from 'next/link';

// Only set when the server reports every setup step done AND the user
// closes the wizard - never on a simple dismiss.
const WIZARD_DONE_KEY = 'nyxcitadel:setup-wizard-done:v2';
// Steps the user chose to skip (per browser). Skipping never marks a step
// done; done state comes only from /api/setup-status.
const WIZARD_SKIPPED_KEY = 'nyxcitadel:setup-wizard-skipped:v2';
// WelcomeOnboarding sets this when user explicitly dismisses that modal
const WELCOME_SEEN_KEY = 'nyxcitadel:onboarding-seen:v1';

interface SetupStep {
  id: string;
  title: string;
  description: string;
  done: boolean;
  href: string;
  actionLabel: string;
  evidence: string;
}

interface SetupStatus {
  steps: SetupStep[];
  doneCount: number;
  totalSteps: number;
  complete: boolean;
  nextStep: SetupStep | null;
}

const STEP_ICONS: Record<string, LucideIcon> = {
  'facility-details': Building2,
  'invite-team': Users,
  'first-policies': FileText,
  'first-drill-or-round': ClipboardList,
};

export function SetupWizard() {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/setup-status');
      if (!res.ok) return;
      const data = (await res.json()) as SetupStatus;
      setStatus(data);
    } catch { /* wizard stays quiet on failure */ }
  }, []);

  /** Open wizard only if not permanently dismissed. */
  const tryOpen = useCallback(() => {
    if (!window.localStorage.getItem(WIZARD_DONE_KEY)) setIsOpen(true);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(WIZARD_SKIPPED_KEY);
      if (saved) setSkipped(new Set(JSON.parse(saved)));
    } catch { /* ignore */ }

    if (window.localStorage.getItem(WIZARD_DONE_KEY)) return;
    loadStatus();

    if (window.localStorage.getItem(WELCOME_SEEN_KEY)) {
      setIsOpen(true);
    } else {
      const handler = () => setIsOpen(true);
      window.addEventListener('nyx:welcome-done', handler);
      return () => window.removeEventListener('nyx:welcome-done', handler);
    }
  }, [loadStatus]);

  /* Allow the TopBar "Setup Guide" button to reopen the wizard */
  useEffect(() => {
    window.addEventListener('nyx:open-setup-wizard', tryOpen);
    return () => window.removeEventListener('nyx:open-setup-wizard', tryOpen);
  }, [tryOpen]);

  const skipStep = useCallback((stepId: string) => {
    setSkipped(prev => {
      const next = new Set(prev);
      next.add(stepId);
      window.localStorage.setItem(WIZARD_SKIPPED_KEY, JSON.stringify(Array.from(next)));
      return next;
    });
  }, []);

  const closeForSession = () => setIsOpen(false);
  const closePermanently = () => {
    setIsOpen(false);
    window.localStorage.setItem(WIZARD_DONE_KEY, 'true');
    window.dispatchEvent(new Event('nyx:setup-wizard-done'));
  };

  if (!isOpen) return null;

  const steps = status?.steps ?? [];
  const doneCount = status?.doneCount ?? 0;
  const allDone = status?.complete ?? false;
  const handledCount = steps.filter(s => s.done || skipped.has(s.id)).length;
  const pct = steps.length > 0 ? Math.round((handledCount / steps.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border border-amber-500/30 rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">

        <button
          onClick={closeForSession}
          aria-label="Close setup guide for now"
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition z-10 min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-white">
              {allDone ? 'Setup complete' : 'Set up your facility'}
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              {allDone
                ? 'Every step below is backed by real records in your facility. This guide will not show again.'
                : 'Four steps, in order. Each one checks itself off when the record exists - no sample data is loaded for you.'}
            </p>

            {!allDone && (
              <div className="space-y-1.5 mt-4">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Setup progress: {doneCount} of {steps.length} done</span>
                  <span className="font-medium text-slate-400">{pct}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-700/60 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {!status && (
            <div className="flex items-center gap-2 text-sm text-slate-400 py-6">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking your setup...
            </div>
          )}

          {status && !allDone && (
            <div className="space-y-2 mb-6">
              {steps.map((step, index) => {
                const Icon = STEP_ICONS[step.id] ?? FileText;
                const isSkipped = skipped.has(step.id) && !step.done;
                return (
                  <div
                    key={step.id}
                    className={[
                      'w-full p-4 rounded-xl border',
                      step.done
                        ? 'bg-emerald-500/10 border-emerald-500/25 opacity-80'
                        : 'bg-white/5 border-slate-700/50',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 mt-0.5">
                        {step.done ? (
                          <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                            <CheckCircle className="w-3.5 h-3.5 text-white" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-xs font-bold text-slate-400">
                            {index + 1}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${step.done ? 'text-emerald-400' : 'text-slate-400'}`} />
                          <span className={`text-sm font-semibold leading-tight ${step.done ? 'text-emerald-400' : 'text-white'}`}>
                            {step.title}
                          </span>
                          {isSkipped && (
                            <span className="text-[11px] font-medium text-slate-500 border border-slate-600 rounded-full px-2 py-0.5">Skipped</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">{step.description}</p>
                        <p className="text-[11px] text-slate-500 mt-1">{step.evidence}</p>

                        {!step.done && (
                          <div className="flex flex-wrap gap-2 mt-3">
                            <Link
                              href={step.href}
                              onClick={closeForSession}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-amber-500 text-black text-xs font-bold hover:bg-amber-400 transition-colors"
                            >
                              {step.actionLabel} <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                            {!isSkipped && (
                              <button
                                type="button"
                                onClick={() => skipStep(step.id)}
                                className="min-h-[44px] px-4 rounded-lg border border-slate-600 text-slate-300 text-xs font-medium hover:bg-white/5"
                              >
                                Skip for now
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {status && allDone && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-5 mb-6 text-center">
              <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
              <p className="text-emerald-300 text-sm font-medium">Facility configured and ready for your team.</p>
              <p className="text-slate-400 text-xs mt-1">You can revisit any step from Settings.</p>
            </div>
          )}

          <div className="flex gap-3">
            {allDone ? (
              <button
                onClick={closePermanently}
                className="w-full px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-all min-h-[44px]"
              >
                Got it - go to dashboard
              </button>
            ) : (
              <button
                onClick={closeForSession}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-700/50 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-all min-h-[44px]"
              >
                Dismiss for now
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
