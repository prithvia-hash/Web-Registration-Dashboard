import React from 'react';
import { X, Star, Check, Bookmark, Ban, RotateCcw } from 'lucide-react';
import {
  FlatUnit,
  LocalUnitAnnotation,
  LocalUnitStatus,
  ProjectSpec,
} from '../data/projects';

interface UnitInspectorDrawerProps {
  project: ProjectSpec;
  flat: FlatUnit | null;
  annotation: LocalUnitAnnotation | undefined;
  onClose: () => void;
  onUpdateAnnotation: (flatId: string, next: LocalUnitAnnotation) => void;
}

const STATUS_OPTIONS: {
  value: LocalUnitStatus;
  label: string;
  icon: React.ReactNode;
}[] = [
  { value: 'unmarked', label: 'Unmarked', icon: <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> },
  { value: 'shortlisted', label: 'Shortlist', icon: <Star className="w-3.5 h-3.5" aria-hidden="true" /> },
  { value: 'available', label: 'Available', icon: <Check className="w-3.5 h-3.5" aria-hidden="true" /> },
  { value: 'booked', label: 'Booked', icon: <Bookmark className="w-3.5 h-3.5" aria-hidden="true" /> },
  { value: 'omitted', label: 'RERA Omitted', icon: <Ban className="w-3.5 h-3.5" aria-hidden="true" /> },
];

export const UnitInspectorDrawer: React.FC<UnitInspectorDrawerProps> = ({
  project,
  flat,
  annotation,
  onClose,
  onUpdateAnnotation,
}) => {
  const [noteDraft, setNoteDraft] = React.useState(annotation?.note ?? '');

  React.useEffect(() => {
    setNoteDraft(annotation?.note ?? '');
  }, [flat?.id, project.id, annotation?.note]);

  React.useEffect(() => {
    if (!flat) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [flat, onClose]);

  if (!flat) return null;

  const block = project.blocks.find((b) => b.id === flat.blockId)!;
  const currentStatus: LocalUnitStatus = annotation?.status ?? 'unmarked';

  const handleStatusChange = (status: LocalUnitStatus) => {
    onUpdateAnnotation(flat.id, {
      status,
      note: noteDraft,
    });
  };

  const handleNoteBlur = () => {
    if (noteDraft !== (annotation?.note ?? '')) {
      onUpdateAnnotation(flat.id, {
        status: currentStatus,
        note: noteDraft,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-inspector-title"
    >
      <aside
        className="w-full max-w-md bg-[#0D1524] border-l border-[#1E2B42] h-full overflow-y-auto p-6 flex flex-col justify-between gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1A253A]">
            <div>
              <div className="text-xs text-slate-400">
                {project.name} · {block.name}
                {block.phase ? ` (${block.phase})` : ''} · {flat.floorFullLabel}
              </div>
              <h2
                id="unit-inspector-title"
                className="mt-1 text-2xl font-bold text-white font-mono-tabular tracking-tight"
              >
                {flat.id}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close unit details"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#172338] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Specifications Grid */}
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 rounded-lg bg-[#0A111D] border border-[#182438]">
              <dt className="text-xs text-slate-400">Configuration</dt>
              <dd className="mt-1 font-semibold text-white">
                {flat.unitType}
                {flat.isReraFloorException ? ' (Floor 1 RERA)' : ''}
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0A111D] border border-[#182438]">
              <dt className="text-xs text-slate-400">Floor Level</dt>
              <dd className="mt-1 font-semibold text-white">{flat.floorFullLabel}</dd>
            </div>
            <div
              className={`p-3.5 rounded-lg bg-[#0A111D] border border-[#182438] ${
                flat.facing ? '' : 'col-span-2'
              }`}
            >
              <dt className="text-xs text-slate-400">Saleable Area</dt>
              <dd className="mt-1 font-semibold text-white font-mono-tabular">
                {flat.areaSqFt ?? '—'}
              </dd>
            </div>
            {flat.facing && (
              <div className="p-3.5 rounded-lg bg-[#0A111D] border border-[#182438]">
                <dt className="text-xs text-slate-400">Facing</dt>
                <dd className="mt-1 font-semibold text-white">{flat.facing}</dd>
              </div>
            )}
          </dl>

          {/* Local Tracker Status */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-300">
              Mark Flat Status (Saved Locally)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleStatusChange(opt.value)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    currentStatus === opt.value
                      ? 'bg-[#1D2B44] border-amber-400/70 text-white'
                      : 'bg-[#0A111D] border-[#182438] text-slate-300 hover:border-[#2C3F60] hover:text-white'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Personal Note */}
          <div className="space-y-2">
            <label
              htmlFor="flat-note-input"
              className="block text-xs font-medium text-slate-300"
            >
              Personal Notes (Facing, sq.ft., RERA verification)
            </label>
            <textarea
              id="flat-note-input"
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={handleNoteBlur}
              placeholder={`e.g., East facing, verify sq.ft in RERA ${project.reraId}...`}
              className="w-full rounded-lg bg-[#0A111D] border border-[#1E2B42] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#1A253A] flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">Stored in browser storage</span>
          <button
            type="button"
            onClick={() => {
              handleNoteBlur();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
};
