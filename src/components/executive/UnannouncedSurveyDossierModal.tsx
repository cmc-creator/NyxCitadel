'use client';

import { useState } from 'react';
import { ShieldAlert, Printer, FileText, Building2, X, Users } from 'lucide-react';

export interface SurveyDossierFacility {
  name: string;
  licenseNumber?: string | null;
  licenseExpiry?: string | null;
  jcAhcId?: string | null;
  medicareId?: string | null;
  medicaidId?: string | null;
  facilityType?: string | null;
  bedCount?: number | null;
  city?: string | null;
  state?: string | null;
}

export interface SurveyDossierContact {
  id: string;
  name: string | null;
  email: string;
  title: string | null;
  role: string;
  phone: string | null;
}

export interface SurveyDossierCounts {
  policies: number;
  documents: number;
  surveys: number;
  drills: number;
  openCaps: number;
  openLigatureItems: number;
}

interface UnannouncedSurveyDossierModalProps {
  facility?: SurveyDossierFacility | null;
  contacts?: SurveyDossierContact[];
  counts?: SurveyDossierCounts | null;
}

function formatLabel(value: string) {
  return value.replace(/_/g, ' ');
}

function orNotRecorded(value?: string | null) {
  return value?.trim() ? value : 'Not recorded';
}

export function UnannouncedSurveyDossierModal({
  facility,
  contacts = [],
  counts,
}: UnannouncedSurveyDossierModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const location = facility?.city ? `${facility.city}, ${facility.state}` : null;

  return (
    <>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-bold transition-all shadow-lg shadow-red-950/40 border border-red-400/40 animate-pulse hover:animate-none"
      >
        <ShieldAlert className="w-4 h-4 text-white" />
        <span>Surveyor in Lobby (1-Click Dossier)</span>
      </button>

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-card border border-red-500/40 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="bg-gradient-to-r from-red-950 via-slate-900 to-amber-950 p-5 border-b border-red-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center">
                  <ShieldAlert className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h2 className="font-bold text-white text-base">
                    Surveyor Arrival Readiness Dossier
                  </h2>
                  <p className="text-xs text-slate-300">
                    {facility?.name ?? 'Facility not recorded'}
                    {facility?.licenseNumber ? ` · License #${facility.licenseNumber}` : ''}
                    {facility?.bedCount != null ? ` · ${facility.bedCount} Beds` : ''}
                    {location ? ` · ${location}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition shadow-md"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Packet
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Content */}
            <div className="p-6 overflow-y-auto space-y-6 text-foreground print:p-0">
              <div className="bg-muted/40 border border-border/60 rounded-xl p-4 text-xs leading-relaxed text-muted-foreground">
                This dossier is built from the facility record and the current record counts in
                NyxCitadel. Review the source records before presenting them to a surveyor.
              </div>

              {/* Grid 1: Facility record and record counts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-muted/40 border border-border/60 rounded-xl p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                    <Building2 className="w-4 h-4 text-teal-500" /> Facility Licenses & Accreditation
                  </h3>
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex justify-between border-b border-border/40 pb-1">
                      <span>ADHS License Number:</span>
                      <span className="font-mono font-bold text-foreground">{orNotRecorded(facility?.licenseNumber)}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/40 pb-1">
                      <span>License Expiry:</span>
                      <span className="font-mono font-bold text-foreground">{orNotRecorded(facility?.licenseExpiry)}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/40 pb-1">
                      <span>Joint Commission ID:</span>
                      <span className="font-mono font-bold text-foreground">{orNotRecorded(facility?.jcAhcId)}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/40 pb-1">
                      <span>Medicare ID:</span>
                      <span className="font-mono font-bold text-foreground">{orNotRecorded(facility?.medicareId)}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/40 pb-1">
                      <span>Medicaid ID:</span>
                      <span className="font-mono font-bold text-foreground">{orNotRecorded(facility?.medicaidId)}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/40 pb-1">
                      <span>Facility Type:</span>
                      <span className="font-bold text-foreground">{facility?.facilityType ? formatLabel(facility.facilityType) : 'Not recorded'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Licensed Bed Capacity:</span>
                      <span className="font-bold text-foreground">{facility?.bedCount != null ? facility.bedCount : 'Not recorded'}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-muted/40 border border-border/60 rounded-xl p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                    <FileText className="w-4 h-4 text-teal-500" /> Current Record Counts
                  </h3>
                  {counts ? (
                    <div className="space-y-1.5 text-xs text-muted-foreground">
                      <div className="flex justify-between border-b border-border/40 pb-1">
                        <span>Policies:</span>
                        <span className="font-bold text-foreground">{counts.policies}</span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 pb-1">
                        <span>Documents:</span>
                        <span className="font-bold text-foreground">{counts.documents}</span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 pb-1">
                        <span>Surveys:</span>
                        <span className="font-bold text-foreground">{counts.surveys}</span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 pb-1">
                        <span>Drills:</span>
                        <span className="font-bold text-foreground">{counts.drills}</span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 pb-1">
                        <span>Open CAPs:</span>
                        <span className="font-bold text-foreground">{counts.openCaps}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Open Ligature Risk Items:</span>
                        <span className="font-bold text-foreground">{counts.openLigatureItems}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Record counts are unavailable.</p>
                  )}
                </div>
              </div>

              {/* Facility Contacts */}
              <div className="bg-muted/40 border border-border/60 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-amber-400" /> Facility Contacts
                </h3>
                {contacts.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No facility contacts recorded.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    {contacts.map((contact) => (
                      <div key={contact.id} className="p-2.5 rounded-lg bg-card border border-border">
                        <p className="font-bold text-foreground">{contact.name || contact.email}</p>
                        <p className="text-[11px] text-teal-400">{contact.title || formatLabel(contact.role)}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{contact.email}</p>
                        {contact.phone && (
                          <p className="text-[10px] text-muted-foreground">{contact.phone}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-border/60 pt-4 flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5 text-teal-400 font-semibold">
                  <FileText className="w-4 h-4" /> Compiled from NyxCitadel facility records
                </span>
                <span>{facility?.name ?? ''}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
