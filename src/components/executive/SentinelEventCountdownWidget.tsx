'use client';

import { useState, useEffect } from 'react';
import { Clock, FileText, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export interface SentinelCountdownIncident {
  id: string;
  irNumber: string;
  incidentType: string;
  incidentDate: string;
}

function formatLabel(value: string) {
  return value.replace(/_/g, ' ');
}

export function SentinelEventCountdownWidget({ incident }: { incident: SentinelCountdownIncident | null }) {
  const deadline = incident ? new Date(incident.incidentDate).getTime() + 24 * 60 * 60 * 1000 : null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!incident) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [incident]);

  if (!incident || deadline == null) return null;

  const remainingMs = deadline - now;
  const overdue = remainingMs <= 0;
  const clamped = Math.max(0, remainingMs);
  const hours = Math.floor(clamped / 3600000);
  const minutes = Math.floor((clamped % 3600000) / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);

  return (
    <div className="bg-gradient-to-r from-red-950/40 via-slate-900 to-amber-950/40 border border-red-500/40 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center flex-shrink-0">
          <Clock className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-white text-xs uppercase tracking-wider">
              AZ ADHS R9-10 Mandatory 24h Reporting Countdown
            </h4>
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-red-500/20 text-red-300 border border-red-500/30">
              {overdue ? 'WINDOW PASSED' : 'ACTIVE TIMER'}
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-0.5">
            Incident <span className="font-mono font-bold text-amber-300">{incident.irNumber}</span> ({formatLabel(incident.incidentType)}) requires state filing.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 font-mono text-base font-extrabold text-red-400 bg-red-950/60 px-3 py-1.5 rounded-xl border border-red-500/30">
          <span>{String(hours).padStart(2, '0')}h</span> :
          <span>{String(minutes).padStart(2, '0')}m</span> :
          <span>{String(seconds).padStart(2, '0')}s</span>
        </div>

        <Link
          href={`/trackers/ir-iad/${incident.id}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition shadow-md"
        >
          <FileText className="w-3.5 h-3.5" />
          Review ADHS Draft <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
