import { Clipboard, Plus, AlertTriangle } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

const statusConfig: Record<string, { label: string; color: string }> = {
  RECONCILED:            { label: 'Reconciled',          color: 'bg-emerald-100 text-emerald-700' },
  DISCREPANCY_OPEN:      { label: 'Discrepancy Open',    color: 'bg-red-100 text-red-700' },
  DISCREPANCY_EXPLAINED: { label: 'Explained',           color: 'bg-amber-100 text-amber-700' },
  REPORTED_DEA:          { label: 'Reported to DEA',     color: 'bg-teal-100 text-teal-700' },
  INVESTIGATION:         { label: 'Under Investigation', color: 'bg-orange-100 text-orange-700' },
};

export default async function ControlledSubstancesPage() {
  const session = await auth();
  if (!session) redirect('/login');
  const facilityId = session.user.facilityId;

  const logs = await prisma.controlledSubstanceLog.findMany({
    where: { facilityId },
    orderBy: [{ logDate: 'desc' }],
    take: 60,
  });

  const discrepancies = logs.filter(l => l.status === 'DISCREPANCY_OPEN').length;
  const ytdDiscrepancies = logs.filter(l => l.discrepancyFound).length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Clipboard className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white">Controlled Substance Log</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">DEA Schedule II-V</span>
          </div>
          <p className="text-muted-foreground/70 text-sm">Shift count verification, waste reconciliation, and discrepancy tracking for controlled substances.</p>
        </div>
        <a href="/pharmacy/controlled-substances/new" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" /> Enter Count
        </a>
      </div>

      {discrepancies > 0 && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-300">{discrepancies} open discrepancy requiring investigation</p>
            <p className="text-xs text-red-200/70 mt-0.5">Notify pharmacy director, review floor access, and complete discrepancy investigation per policy. DEA reporting may be required if theft is suspected.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Logs (recent 60)',    value: logs.length,        color: 'text-emerald-400' },
          { label: 'Open Discrepancies',  value: discrepancies,      color: discrepancies > 0 ? 'text-red-400' : 'text-emerald-400' },
          { label: 'All Discrepancies',   value: ytdDiscrepancies,   color: ytdDiscrepancies > 0 ? 'text-amber-400' : 'text-muted-foreground/70' },
        ].map(s => (
          <div key={s.label} className="rounded-xl bg-slate-800/50 border border-white/10 p-4 text-center">
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground/70 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-slate-800/50 border border-white/10 overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-slate-900/40 border-b border-white/10">
            <tr>
              {['Date', 'Unit', 'Shift', 'Medication', 'Schedule', 'Expected', 'Counted', 'Difference', 'Status'].map(h => (
                <th key={h} className="text-left text-xs font-semibold text-muted-foreground/70 px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {logs.length === 0 ? (
              <tr><td colSpan={9} className="text-center py-8 text-muted-foreground text-sm">No controlled substance log entries.</td></tr>
            ) : logs.map(l => (
              <tr key={l.id} className={`hover:bg-white/5 transition-colors ${l.discrepancyFound ? 'bg-red-500/5' : ''}`}>
                <td className="px-3 py-3 text-muted-foreground/70 text-xs">{l.logDate.toLocaleDateString()}</td>
                <td className="px-3 py-3 text-slate-300 text-xs">{l.unit}</td>
                <td className="px-3 py-3 text-muted-foreground/70 text-xs">{l.shift}</td>
                <td className="px-3 py-3 font-semibold text-white text-xs">{l.medicationName}</td>
                <td className="px-3 py-3 text-xs">
                  <span className="text-xs font-semibold text-red-300 bg-red-900/30 px-2 py-0.5 rounded">{l.schedule.replace('_', ' ')}</span>
                </td>
                <td className="px-3 py-3 text-slate-300 text-xs">{l.amountExpected}</td>
                <td className="px-3 py-3 text-slate-300 text-xs">{l.amountCounted}</td>
                <td className={`px-3 py-3 font-bold text-xs ${l.countDifference !== 0 ? 'text-red-400' : 'text-muted-foreground'}`}>
                  {l.countDifference !== 0 ? `−${Math.abs(l.countDifference)}` : '0'}
                </td>
                <td className="px-3 py-3">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusConfig[l.status]?.color ?? 'bg-muted/30 text-muted-foreground'}`}>
                    {statusConfig[l.status]?.label ?? l.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
