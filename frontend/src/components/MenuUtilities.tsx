import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  AlertTriangle,
  ClipboardCheck,
  PanelsTopLeft,
  LayoutGrid,
  ArrowRight,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import { ROLES, getRoleDefinition, NavTabId } from '../config/navigation';
import { ExecutiveSummary } from '../types';

interface RoleSelectorProps {
  currentRole: string;
  onChangeRole: (role: string) => void;
  variant?: 'light' | 'compact';
}

export const RoleSelector: React.FC<RoleSelectorProps> = ({
  currentRole,
  onChangeRole,
  variant = 'light',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const currentRoleObj = getRoleDefinition(currentRole);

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

  return (
    <div ref={containerRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex items-center space-x-2 py-1.5 px-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs transition-all focus:outline-none focus:ring-2 focus:ring-sky-500/30 ${
          open ? 'ring-2 ring-sky-500/20 border-sky-300 bg-white' : ''
        }`}
        title="Cambiar perfil institucional y permisos"
      >
        <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${currentRoleObj.accentClass}`}>
          {currentRoleObj.initials}
        </span>
        {variant === 'light' && (
          <div className="text-left hidden sm:block">
            <span className="text-[10px] text-slate-400 uppercase font-bold block leading-none">
              Perfil Activo
            </span>
            <span className="font-bold text-slate-800 text-xs">{currentRoleObj.shortLabel}</span>
          </div>
        )}
        {variant === 'compact' && (
          <span className="font-bold text-slate-800 hidden sm:inline">{currentRoleObj.shortLabel}</span>
        )}
        <span className="font-bold text-slate-800 sm:hidden">{currentRoleObj.shortLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
            open ? 'rotate-180 text-sky-600' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs animate-popIn origin-top-right"
        >
          <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
              <Shield className="w-3 h-3 text-sky-600" />
              <span>Simulación de Roles (RBAC)</span>
            </span>
            <span className="text-[10px] font-mono text-emerald-600 font-semibold">Activo</span>
          </div>
          <div className="max-h-80 overflow-y-auto py-1">
            {ROLES.map((r) => {
              const isSelected = r.key === currentRole;
              return (
                <button
                  key={r.key}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChangeRole(r.key);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 transition-colors ${
                    isSelected ? 'bg-sky-50/80 text-sky-900' : 'text-slate-700'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${r.accentClass}`}>
                      {r.initials}
                    </span>
                    <div className="min-w-0">
                      <div className={`font-semibold truncate ${isSelected ? 'text-sky-950' : 'text-slate-900'}`}>
                        {r.label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{r.roleDesc}</div>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-sky-600 flex-shrink-0 ml-2" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface NotificationsPopoverProps {
  summary: ExecutiveSummary | null;
  pendingReportsCount: number;
  onSelectProject: (projectId: string) => void;
  onNavigate: (tab: NavTabId, subTab?: string) => void;
}

export const NotificationsPopover: React.FC<NotificationsPopoverProps> = ({
  summary,
  pendingReportsCount,
  onSelectProject,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  return (
    <div ref={containerRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Centro de alertas y fiscalización"
        title="Alertas de obras y fiscalización pendiente"
        className={`relative p-2 rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-sky-500/30 ${
          open
            ? 'bg-sky-50 border-sky-300 text-sky-700'
            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
        }`}
      >
        <Bell className="w-4 h-4" />
        {totalAlerts > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white">
            {totalAlerts}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-popIn origin-top-right">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-900">Centro de Alertas Municipales</h3>
              <p className="text-[11px] text-slate-500">
                Desvíos de cronograma y reportes por validar
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
              {totalAlerts} {totalAlerts === 1 ? 'aviso' : 'avisos'}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {pendingReportsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onNavigate('field', 'review');
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-amber-50/70 transition-colors flex items-start space-x-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Avances pendientes de validación
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                      {pendingReportsCount}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Reportes con GPS esperan aprobación del Fiscal de Obras.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-700 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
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
                className="w-full text-left px-4 py-3 hover:bg-rose-50/60 transition-colors flex items-start space-x-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] font-mono font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                      {proj.code}
                    </span>
                    <span className="text-[10px] font-semibold text-rose-600">
                      Cumplimiento {(proj.compliance_index * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 truncate mt-1">
                    {proj.name}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Real: {proj.real_progress_pct}% vs Prog: {proj.planned_progress_pct}%
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-700 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
              </button>
            ))}

            {totalAlerts === 0 && (
              <div className="px-4 py-8 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-800">Sin alertas críticas activas</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Todas las obras y reportes están al día.
                </p>
              </div>
            )}
          </div>

          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onNavigate('dashboard');
                setOpen(false);
              }}
              className="text-[11px] font-bold text-sky-700 hover:text-sky-900 transition-colors"
            >
              Ver tablero de semáforos →
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('projects', 'scurve');
                setOpen(false);
              }}
              className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Curva S
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface LayoutSwitcherProps {
  layoutStyle: 'sidebar' | 'topbar';
  onChangeLayout: (style: 'sidebar' | 'topbar') => void;
}

export const LayoutSwitcher: React.FC<LayoutSwitcherProps> = ({
  layoutStyle,
  onChangeLayout,
}) => {
  return (
    <div
      className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs flex-shrink-0"
      role="group"
      aria-label="Estilo de barra de menú"
    >
      <button
        type="button"
        onClick={() => onChangeLayout('sidebar')}
        className={`px-2 sm:px-2.5 py-1 rounded-md font-semibold transition-all flex items-center space-x-1 ${
          layoutStyle === 'sidebar'
            ? 'bg-white text-sky-800 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
        title="Menú lateral interactivo plegable"
      >
        <PanelsTopLeft className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Lateral</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeLayout('topbar')}
        className={`px-2 sm:px-2.5 py-1 rounded-md font-semibold transition-all flex items-center space-x-1 ${
          layoutStyle === 'topbar'
            ? 'bg-white text-sky-800 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
        title="Barra de menú superior con submenús"
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Superior</span>
      </button>
    </div>
  );
};
