import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  CornerDownLeft,
  Compass,
  FolderKanban,
  UserCheck,
  SlidersHorizontal,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { ALL_NAV_ITEMS, ROLES, NavTabId } from '../config/navigation';
import { Project, ExecutiveSummary } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  summary: ExecutiveSummary | null;
  currentRole: string;
  theme: 'dark' | 'light';
  isCollapsed: boolean;
  onNavigate: (tab: NavTabId, subTab?: string) => void;
  onSelectProject: (projectId: string) => void;
  onChangeRole: (role: string) => void;
  onToggleTheme: () => void;
  onToggleCollapse: () => void;
  onRefresh: () => void;
}

interface PaletteEntry {
  id: string;
  group: 'Módulos' | 'Sub-secciones' | 'Obras Municipales' | 'Roles' | 'Acciones';
  title: string;
  subtitle: string;
  badge?: string;
  dotColor?: 'green' | 'yellow' | 'red';
  shortcut?: string;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  projects,
  summary,
  currentRole,
  theme,
  isCollapsed,
  onNavigate,
  onSelectProject,
  onChangeRole,
  onToggleTheme,
  onToggleCollapse,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const projectLightMap = useMemo(() => {
    const map: Record<string, 'green' | 'yellow' | 'red'> = {};
    summary?.areas_summary.forEach((area) => {
      area.projects_summary?.forEach((p) => {
        map[p.project_id] = p.traffic_light;
      });
    });
    return map;
  }, [summary]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const items: PaletteEntry[] = [];

    ALL_NAV_ITEMS.forEach((nav) => {
      items.push({
        id: `nav-${nav.id}`,
        group: 'Módulos',
        title: nav.label,
        subtitle: nav.description,
        shortcut: `Alt+${nav.shortcut}`,
        onSelect: () => {
          onNavigate(nav.id);
          onClose();
        },
      });

      nav.subItems?.forEach((sub) => {
        items.push({
          id: `sub-${sub.id}`,
          group: 'Sub-secciones',
          title: `${nav.shortLabel} › ${sub.label}`,
          subtitle: sub.description || nav.label,
          onSelect: () => {
            onNavigate(nav.id, sub.subTab);
            onClose();
          },
        });
      });
    });

    projects.forEach((proj) => {
      items.push({
        id: `proj-${proj.id}`,
        group: 'Obras Municipales',
        title: proj.name,
        subtitle: `${proj.code} · ${proj.location_name}`,
        badge: `Bs. ${proj.budget_allocated.toLocaleString('es-BO')}`,
        dotColor: projectLightMap[proj.id],
        onSelect: () => {
          onSelectProject(proj.id);
          onClose();
        },
      });
    });

    ROLES.forEach((role) => {
      items.push({
        id: `role-${role.key}`,
        group: 'Roles',
        title: `Cambiar a ${role.label}`,
        subtitle: role.roleDesc,
        badge: role.key === currentRole ? 'Activo' : undefined,
        onSelect: () => {
          onChangeRole(role.key);
          onClose();
        },
      });
    });

    items.push({
      id: 'act-theme',
      group: 'Acciones',
      title: theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro Institucional',
      subtitle: 'Alternar tema visual del sistema SGP',
      onSelect: () => {
        onToggleTheme();
        onClose();
      },
    });

    items.push({
      id: 'act-collapse',
      group: 'Acciones',
      title: isCollapsed ? 'Expandir Menú Lateral' : 'Contraer Menú Lateral',
      subtitle: 'Ajustar ancho de la barra lateral en escritorio',
      shortcut: 'Ctrl+B',
      onSelect: () => {
        onToggleCollapse();
        onClose();
      },
    });

    items.push({
      id: 'act-refresh',
      group: 'Acciones',
      title: 'Sincronizar Datos del Municipio',
      subtitle: 'Recargar indicadores, proyectos y reportes pendientes',
      onSelect: () => {
        onRefresh();
        onClose();
      },
    });

    return items;
  }, [
    projects,
    projectLightMap,
    currentRole,
    theme,
    isCollapsed,
    onNavigate,
    onSelectProject,
    onChangeRole,
    onToggleTheme,
    onToggleCollapse,
    onRefresh,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return entries.filter(
        (e) => e.group === 'Módulos' || e.group === 'Obras Municipales' || e.group === 'Acciones'
      );
    }
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.subtitle.toLowerCase().includes(q) ||
        e.group.toLowerCase().includes(q)
    );
  }, [entries, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, filtered, activeIndex, onClose]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  const getGroupIcon = (group: PaletteEntry['group']) => {
    switch (group) {
      case 'Módulos':
      case 'Sub-secciones':
        return <Compass className="w-4 h-4 text-sky-500 dark:text-sky-400" />;
      case 'Obras Municipales':
        return <FolderKanban className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />;
      case 'Roles':
        return <UserCheck className="w-4 h-4 text-violet-500 dark:text-violet-400" />;
      default:
        return <SlidersHorizontal className="w-4 h-4 text-amber-500 dark:text-amber-400" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center pt-16 sm:pt-24 px-3 sm:px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buscador rápido del sistema"
    >
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl bg-white dark:bg-[#0f1a2e] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1e2f4d] overflow-hidden animate-popIn">
        {/* Input de búsqueda */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-[#1e2f4d] bg-slate-50/70 dark:bg-[#0b1324]">
          <Search className="w-5 h-5 text-sky-600 dark:text-sky-400 flex-shrink-0 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar módulo, Forma POA, obra municipal, rol o acción..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none font-medium"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md mr-1"
              title="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono font-semibold px-2 py-1 rounded bg-slate-200/80 dark:bg-[#16243e] text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-[#1e2f4d] transition-colors"
          >
            ESC
          </button>
        </div>

        {/* Lista de resultados */}
        <div
          ref={listRef}
          className="max-h-96 overflow-y-auto py-2 divide-y divide-slate-100/80 dark:divide-[#1e2f4d]/70"
        >
          {filtered.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <RefreshCw className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No se encontraron coincidencias
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Intente buscar por nombre de obra, código PRY, Forma 1/2/3 o módulo.
              </p>
            </div>
          ) : (
            filtered.map((entry, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-idx={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={entry.onSelect}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-950 dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-[#16243e]/60 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border ${
                        isSelected
                          ? 'bg-white dark:bg-[#16243e] border-sky-200 dark:border-sky-500/40 shadow-sm'
                          : 'bg-slate-100 dark:bg-[#0b1324] border-slate-200/70 dark:border-[#1e2f4d]'
                      }`}
                    >
                      {getGroupIcon(entry.group)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        {entry.dotColor && (
                          <span
                            className={`w-2 h-2 rounded-full flex-shrink-0 ${
                              entry.dotColor === 'green'
                                ? 'bg-emerald-500'
                                : entry.dotColor === 'yellow'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                          />
                        )}
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {entry.title}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#16243e] text-slate-500 dark:text-slate-400 flex-shrink-0">
                          {entry.group}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {entry.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 flex-shrink-0">
                    {entry.badge && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                        {entry.badge}
                      </span>
                    )}
                    {entry.shortcut && (
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#16243e] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#243656]">
                        {entry.shortcut}
                      </span>
                    )}
                    <ArrowRight
                      className={`w-3.5 h-3.5 transition-transform ${
                        isSelected ? 'text-sky-500 dark:text-sky-400 translate-x-0.5' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Pie de atajos */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0b1324] border-t border-slate-200 dark:border-[#1e2f4d] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center space-x-3">
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 bg-white dark:bg-[#16243e] border border-slate-300 dark:border-[#243656] rounded text-[10px] font-mono">
                ↑↓
              </kbd>
              <span>Navegar</span>
            </span>
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 bg-white dark:bg-[#16243e] border border-slate-300 dark:border-[#243656] rounded text-[10px] font-mono flex items-center">
                <CornerDownLeft className="w-2.5 h-2.5" />
              </kbd>
              <span>Abrir</span>
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {filtered.length} resultados
          </span>
        </div>
      </div>
    </div>
  );
};
