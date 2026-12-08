import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  AlertTriangle,
  ClipboardCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { NavTabId } from '../config/navigation';
import { ExecutiveSummary } from '../types';

interface NotificationsPopoverProps {
  summary: ExecutiveSummary | null;
  pendingReportsCount: number;
  onSelectProject: (projectId: string) => void;
  onNavigate: (tab: NavTabId, subTab?: string) => void;
  placement?: 'sidebar' | 'dropdown';
  compact?: boolean;
}

export const NotificationsPopover: React.FC<NotificationsPopoverProps> = ({
  summary,
  pendingReportsCount,
  onSelectProject,
  onNavigate,
  placement = 'sidebar',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 80, left: 280 });
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const criticalProjects = summary?.critical_projects || [];
  const totalAlerts = criticalProjects.length + (pendingReportsCount > 0 ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open && placement === 'sidebar' && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setCoords({
        top: Math.min(rect.top, Math.max(16, window.innerHeight - 400)),
        left: rect.right + 12,
      });
    }
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className="relative flex-shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-label="Centro de alertas y fiscalización"
        title="Alertas de obras y fiscalización pendiente"
        className={`relative flex items-center justify-center rounded-xl border transition-all focus:outline-none focus:ring-2 focus:ring-sky-500/40 ${
          compact ? 'w-10 h-9' : 'px-2.5 py-2 space-x-1.5'
        } ${
          placement === 'sidebar'
            ? open
              ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
              : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
            : open
            ? 'bg-sky-50 dark:bg-sky-500/20 border-sky-300 dark:border-sky-500/40 text-sky-700 dark:text-sky-300'
            : 'bg-slate-100 dark:bg-[#16243e] hover:bg-slate-200 dark:hover:bg-[#1e2f4d] border-slate-200 dark:border-[#223556] text-slate-700 dark:text-slate-200'
        }`}
      >
        <Bell className="w-4 h-4 flex-shrink-0" />
        {!compact && <span className="text-[11px] font-semibold">Alertas</span>}
        {totalAlerts > 0 && (
          <span
            className={`${
              compact
                ? 'absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1'
                : 'min-w-[18px] h-[18px] px-1'
            } rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm`}
          >
            {totalAlerts}
          </span>
        )}
      </button>

      {open && (
        <div
          style={
            placement === 'sidebar' && typeof window !== 'undefined' && window.innerWidth >= 1024
              ? { position: 'fixed', top: `${coords.top}px`, left: `${coords.left}px` }
              : undefined
          }
          className={`${
            placement === 'sidebar'
              ? 'fixed lg:fixed left-3 right-3 lg:right-auto top-20 lg:top-auto lg:w-96 animate-flyoutIn'
              : 'absolute right-0 mt-2 w-80 sm:w-96 animate-popIn origin-top-right'
          } bg-white dark:bg-[#0f1a2e] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1e2f4d] overflow-hidden z-[75]`}
        >
          <div className="px-4 py-3 bg-slate-50 dark:bg-[#0b1324] border-b border-slate-200 dark:border-[#1e2f4d] flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Centro de Alertas Municipales
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Desvíos de cronograma y reportes por validar
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-[#16243e] text-slate-700 dark:text-sky-300 border border-transparent dark:border-[#243656]">
              {totalAlerts} {totalAlerts === 1 ? 'aviso' : 'avisos'}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1e2f4d]">
            {pendingReportsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onNavigate('field', 'review');
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-amber-50/70 dark:hover:bg-amber-500/10 transition-colors flex items-start space-x-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Avances pendientes de validación
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-500/30 text-amber-900 dark:text-amber-200">
                      {pendingReportsCount}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Reportes con GPS esperan aprobación del Fiscal de Obras.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
              </button>
            )}

            {criticalProjects.map((proj) => (
              <button
                key={proj.project_id}
                type="button"
                onClick={() => {
                  onSelectProject(proj.project_id);
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 transition-colors flex items-start space-x-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20 px-1.5 py-0.5 rounded">
                      {proj.code}
                    </span>
                    <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                      Cumplimiento {(proj.compliance_index * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate mt-1">
                    {proj.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Real: {proj.real_progress_pct}% vs Prog: {proj.planned_progress_pct}%
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-400 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
              </button>
            ))}

            {totalAlerts === 0 && (
              <div className="px-4 py-8 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Sin alertas críticas activas
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Todas las obras y reportes están al día.
                </p>
              </div>
            )}
          </div>

          <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0b1324] border-t border-slate-200 dark:border-[#1e2f4d] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onNavigate('dashboard');
                setOpen(false);
              }}
              className="text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 transition-colors"
            >
              Ver tablero de semáforos →
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('projects', 'scurve');
                setOpen(false);
              }}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Curva S
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
