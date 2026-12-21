import { FileText, Plus, AlertTriangle } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

const statusConfig: Record<string, { label: string; color: string }> = {
  ACTIVE:          { label: 'Active',          color: 'bg-emerald-100 text-emerald-700' },
  EXPIRED:         { label: 'EXPIRED',         color: 'bg-red-100 text-red-700' },
  EXPIRING_SOON:   { label: 'Expiring Soon',   color: 'bg-amber-100 text-amber-700' },
  PENDING_RENEWAL: { label: 'Renewal Pending', color: 'bg-blue-100 text-blue-700' },
};

export default async function LicensesPage() {
  const session = await auth();
  if (!session) redirect('/login');
  const facilityId = session.user.facilityId;
  const now = new Date();
  const in60 = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

  const licenses = await prisma.providerLicense.findMany({
    where: { provider: { facilityId } },
    include: { provider: { select: { firstName: true, lastName: true } } },
    orderBy: { expiryDate: 'asc' },
  });

  const expired     = licenses.filter(l => l.expiryDate < now).length;
  const expiringSoon = licenses.filter(l => l.expiryDate >= now && l.expiryDate <= in60).length;
  const current     = licenses.filter(l => l.expiryDate > in60).length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <FileText className="w-5 h-5 text-indigo-400" />
            <h1 className="text-xl font-bold text-white">License Tracker</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">TJC MS.06.01</span>
          </div>
          <p className="text-muted-foreground/70 text-sm">Medical licenses, APRN licenses, and DEA registrations � expiry tracking with automated alerts.</p>
        </div>
        <a href="/credentialing/licenses/new" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" /> Add License
        </a>
      </div>

      {(expired > 0 || expiringSoon > 0) && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
          <div>
            {expired > 0 && <p className="text-sm font-semibold text-red-300">{expired} license(s) EXPIRED � providers may not exercise clinical privileges until renewed.</p>}
            {expiringSoon > 0 && <p className="text-sm text-amber-300 mt-1">{expiringSoon} license(s) expiring within 60 days � initiate renewal immediately.</p>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Expired Licenses',        value: expired,      color: expired > 0      ? 'text-red-400'   : 'text-emerald-400' },
          { label: 'Expiring Within 60 Days', value: expiringSoon, color: expiringSoon > 0 ? 'text-amber-400' : 'text-emerald-400' },
          { label: 'Active & Current',        value: current,      color: 'text-emerald-400' },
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
              {['Provider', 'License Type', 'License #', 'State', 'Expiry', 'Days', 'Status'].map(h => (
                <th key={h} className="text-left text-xs font-semibold text-muted-foreground/70 px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {licenses.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-muted-foreground text-sm">No licenses on record.</td></tr>
            ) : licenses.map(l => {
              const daysLeft = Math.ceil((l.expiryDate.getTime() - now.getTime()) / 86400000);
              const isExpired = daysLeft < 0;
              const isSoon    = !isExpired && daysLeft <= 60;
              return (
                <tr key={l.id} className={`hover:bg-white/5 transition-colors ${isExpired ? 'bg-red-500/5' : isSoon ? 'bg-amber-500/5' : ''}`}>
                  <td className="px-3 py-3 font-semibold text-white text-xs">{l.provider.lastName}, {l.provider.firstName}</td>
                  <td className="px-3 py-3 text-muted-foreground/70 text-xs">{l.licenseType}</td>
                  <td className="px-3 py-3 text-muted-foreground text-xs font-mono">{l.licenseNumber}</td>
                  <td className="px-3 py-3 text-muted-foreground/70 text-xs">{l.state}</td>
                  <td className="px-3 py-3 text-muted-foreground/70 text-xs">{l.expiryDate.toLocaleDateString()}</td>
                  <td className={`px-3 py-3 text-xs font-bold ${isExpired ? 'text-red-400' : isSoon ? 'text-amber-400' : 'text-muted-foreground'}`}>
                    {isExpired ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d`}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusConfig[l.status]?.color ?? 'bg-muted/30 text-muted-foreground'}`}>
                      {statusConfig[l.status]?.label ?? l.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}