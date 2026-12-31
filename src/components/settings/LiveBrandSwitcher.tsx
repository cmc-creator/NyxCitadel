'use client';

import { useState, useEffect } from 'react';
import { Building2, Palette, X } from 'lucide-react';

interface FacilityBrand {
  name: string;
  shortName: string | null;
  primaryColor: string;
  secondaryColor: string;
  city: string | null;
  state: string;
  facilityType: string;
}

function formatFacilityType(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function LiveBrandSwitcherModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [facility, setFacility] = useState<FacilityBrand | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    // Branding follows the signed-in facility record. Clear any preset a
    // previous version stored so a stale brand cannot override it.
    window.localStorage.removeItem('nyxcitadel:selected-brand');
    document.documentElement.removeAttribute('data-facility');
  }, []);

  useEffect(() => {
    if (!isOpen || facility) return;
    let cancelled = false;
    fetch('/api/facility')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setFacility({
            name: data.name,
            shortName: data.shortName ?? null,
            primaryColor: data.primaryColor ?? '#1e40af',
            secondaryColor: data.secondaryColor ?? '#3b82f6',
            city: data.city ?? null,
            state: data.state ?? 'AZ',
            facilityType: data.facilityType ?? '',
          });
        } else {
          setLoadFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, facility]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400 flex items-center justify-center">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-foreground">Facility Brand</h3>
              <p className="text-xs text-muted-foreground">Branding comes from your facility record.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {facility ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl border border-border/60">
              <div
                className="w-10 h-10 rounded-xl flex-shrink-0 border border-white/20 shadow-sm flex items-center justify-center text-white"
                style={{ backgroundColor: facility.primaryColor }}
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground leading-none">{facility.name}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {facility.city ? `${facility.city}, ${facility.state}` : facility.state}
                  {facility.facilityType ? ` · ${formatFacilityType(facility.facilityType)}` : ''}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Primary color</span>
                <span className="flex items-center gap-2 font-mono">
                  <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: facility.primaryColor }} />
                  {facility.primaryColor}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Secondary color</span>
                <span className="flex items-center gap-2 font-mono">
                  <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: facility.secondaryColor }} />
                  {facility.secondaryColor}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              To change branding, update the facility name and colors in Settings.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {loadFailed ? 'Facility branding is unavailable.' : 'Loading facility branding...'}
          </p>
        )}

        <div className="pt-2 text-right">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all shadow-md"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
