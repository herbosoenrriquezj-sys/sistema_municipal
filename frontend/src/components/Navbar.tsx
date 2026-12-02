import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ChevronDown,
  Search,
  Menu,
  X,
  RefreshCw,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ALL_NAV_ITEMS, NavTabId, NavItem } from '../config/navigation';
import { ExecutiveSummary, Project } from '../types';
import { RoleSelector, NotificationsPopover, LayoutSwitcher } from './MenuUtilities';

interface NavbarProps {
  currentTab: NavTabId;
  activeSubTab: string | null;
  onNavigate: (tab: NavTabId, subTab?: string) => void;
  onSelectProject: (projectId: string, subTab?: 'edt' | 'gantt' | 'scurve' | 'contract') => void;
  selectedProjectId: string | null;
  currentRole: string;
  setCurrentRole: (role: string) => void;
  tenantName: string;
  projects: Project[];
  summary: ExecutiveSummary | null;
  pendingReportsCount: number;
  layoutStyle: 'sidebar' | 'topbar';
  onChangeLayout: (style: 'sidebar' | 'topbar') => void;
  onOpenCommandPalette: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  activeSubTab,
  onNavigate,
  onSelectProject,
  selectedProjectId,
  currentRole,
  setCurrentRole,
  tenantName,
  projects,
  summary,
  pendingReportsCount,
  layoutStyle,
  onChangeLayout,
  onOpenCommandPalette,
  onRefresh,
  isRefreshing,
}) => {
  const [openDropdownId, setOpenDropdownId] = useState<NavTabId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileExpandedId, setMobileExpandedId] = useState<NavTabId | null>(currentTab);
  const navRef = useRef<HTMLElement>(null);

  const projectLightMap = useMemo(() => {
    const map: Record<string, 'green' | 'yellow' | 'red'> = {};
    summary?.areas_summary.forEach((area) => {
      area.projects_summary?.forEach((p) => {
        map[p.project_id] = p.traffic_light;
      });
    });
    return map;
  }, [summary]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdownId(null);
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleNavClick = (item: NavItem) => {
    onNavigate(item.id);
    setOpenDropdownId(null);
    setMobileMenuOpen(false);
  };

  const handleSubClick = (tab: NavTabId, subTab: string) => {
    onNavigate(tab, subTab);
    setOpenDropdownId(null);
    setMobileMenuOpen(false);
  };

  const renderBadge = (item: NavItem, isActive: boolean) => {
    if (item.badgeType === 'projects_count') {
      return (
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
            isActive ? 'bg-sky-600 text-white' : 'bg-slate-200 text-slate-700'
          }`}
        >
          {projects.length}
        </span>
      );
    }
    if (item.badgeType === 'pending_reports' && pendingReportsCount > 0) {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold bg-amber-500 text-slate-950">
          {pendingReportsCount}
        </span>
      );
    }
    if (item.badgeType === 'traffic_light' && (summary?.critical_projects_count || 0) > 0) {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold bg-rose-500 text-white">
          {summary?.critical_projects_count}
        </span>
      );
    }
    return null;
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      {/* 1. Barra Superior Institucional */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
          {/* Izquierda: Menú móvil + Identidad Institucional */}
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              aria-label="Abrir menú de navegación"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 text-left group"
              title="Ir al Tablero General"
            >
              <BrandLogo
                variant="navbar"
                className="group-hover:scale-[1.02] transition-transform"
              />
              <div className="hidden sm:flex items-center space-x-2.5 min-w-0">
                <span className="h-7 w-px bg-slate-200 flex-shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] font-mono font-bold uppercase text-sky-700 block leading-none">
                    Gestión POA 2026
                  </span>
                  <p className="text-xs text-slate-600 font-semibold truncate max-w-[200px] lg:max-w-[260px] mt-0.5">
                    {tenantName || 'Gobierno Autónomo Municipal de Sucre'}
                  </p>
                </div>
              </div>
            </button>
          </div>

          {/* Derecha: Buscador, Refrescar, Notificaciones, Switcher de Layout y Rol */}
          <div className="flex items-center space-x-1.5 sm:space-x-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="hidden md:flex items-center space-x-2 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-500 hover:text-slate-800 transition-colors"
              title="Búsqueda rápida de módulos y obras (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Buscar...</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-400">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="md:hidden p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600"
              aria-label="Buscar módulo u obra"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="hidden sm:flex p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
              title="Sincronizar datos municipales"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-sky-600' : ''}`} />
            </button>

            <NotificationsPopover
              summary={summary}
              pendingReportsCount={pendingReportsCount}
              onSelectProject={(projId) => onSelectProject(projId, 'edt')}
              onNavigate={onNavigate}
            />

            <LayoutSwitcher layoutStyle={layoutStyle} onChangeLayout={onChangeLayout} />

            <RoleSelector currentRole={currentRole} onChangeRole={setCurrentRole} variant="light" />
          </div>
        </div>
      </div>

      {/* 2. Barra de Módulos Interactiva con Submenús Desplegables (Desktop) */}
      <div className="hidden lg:block bg-slate-50/90 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav ref={navRef} className="flex items-center space-x-1 py-1.5" aria-label="Módulos del sistema">
            {ALL_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
              const isDropdownOpen = openDropdownId === item.id;

              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => {
                    if (hasSubItems) setOpenDropdownId(item.id);
                  }}
                  onMouseLeave={() => {
                    if (hasSubItems) setOpenDropdownId(null);
                  }}
                >
                  <div
                    className={`flex items-center rounded-lg transition-all ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className="flex items-center space-x-1.5 py-1.5 pl-3 pr-2 text-xs font-semibold whitespace-nowrap"
                    >
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-sky-400' : 'text-slate-500'}`} />
                      <span>{item.label}</span>
                      {renderBadge(item, isActive)}
                    </button>

                    {hasSubItems && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId((prev) => (prev === item.id ? null : item.id));
                        }}
                        aria-label={`Desplegar opciones de ${item.label}`}
                        aria-expanded={isDropdownOpen}
                        className={`py-1.5 pr-2 pl-0.5 rounded-r-lg transition-colors ${
                          isActive ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-slate-800'
                        }`}
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${
                            isDropdownOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}

                    {!hasSubItems && <span className="w-1" />}
                  </div>

                  {/* Dropdown Interactivo de Sub-secciones */}
                  {hasSubItems && isDropdownOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-50">
                      <div className="w-72 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 animate-popIn origin-top-left">
                        <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            {item.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">Alt+{item.shortcut}</span>
                        </div>

                        <div className="p-1 space-y-0.5">
                          {item.subItems!.map((sub) => {
                            const isSubActive = isActive && activeSubTab === sub.subTab;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleSubClick(item.id, sub.subTab)}
                                className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-start justify-between ${
                                  isSubActive
                                    ? 'bg-sky-50 text-sky-900 font-bold'
                                    : 'text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div>
                                  <div className="font-semibold text-slate-900 flex items-center space-x-1.5">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        isSubActive ? 'bg-sky-600' : 'bg-slate-300'
                                      }`}
                                    />
                                    <span>{sub.label}</span>
                                  </div>
                                  {sub.description && (
                                    <div className="text-[10px] text-slate-500 pl-3 mt-0.5">
                                      {sub.description}
                                    </div>
                                  )}
                                </div>
                                {sub.subTab === 'review' && pendingReportsCount > 0 && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                    {pendingReportsCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {item.id === 'projects' && projects.length > 0 && (
                          <div className="border-t border-slate-100 mt-1 pt-1.5 px-2 pb-1 space-y-0.5">
                            <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Acceso Rápido a Obras
                            </div>
                            {projects.slice(0, 4).map((proj) => {
                              const light = projectLightMap[proj.id];
                              const isSelected = isActive && selectedProjectId === proj.id;
                              return (
                                <button
                                  key={`top-proj-${proj.id}`}
                                  type="button"
                                  onClick={() => {
                                    onSelectProject(proj.id, 'edt');
                                    setOpenDropdownId(null);
                                  }}
                                  className={`w-full text-left px-2 py-1.5 rounded-lg text-[11px] flex items-center space-x-2 transition-colors ${
                                    isSelected
                                      ? 'bg-sky-50 text-sky-900 font-semibold'
                                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                      light === 'green'
                                        ? 'bg-emerald-500'
                                        : light === 'yellow'
                                        ? 'bg-amber-500'
                                        : light === 'red'
                                        ? 'bg-rose-500'
                                        : 'bg-slate-400'
                                    }`}
                                  />
                                  <span className="truncate">{proj.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
      </div>

      {/* 3. Menú Desplegable Móvil / Tablet con Acordeón de Sub-secciones */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-slate-200 shadow-xl max-h-[75vh] overflow-y-auto animate-fadeIn">
          <div className="p-3 space-y-1.5">
            {ALL_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
              const isExpanded = mobileExpandedId === item.id;

              return (
                <div key={`mob-${item.id}`} className="rounded-xl border border-slate-100 overflow-hidden">
                  <div
                    className={`flex items-center justify-between px-3 py-2.5 ${
                      isActive ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className="flex items-center space-x-2.5 flex-1 text-left text-xs font-bold"
                    >
                      <Icon className={`w-4 h-4 ${isActive ? 'text-sky-400' : 'text-slate-500'}`} />
                      <span>{item.label}</span>
                      {renderBadge(item, isActive)}
                    </button>

                    {hasSubItems && (
                      <button
                        type="button"
                        onClick={() => setMobileExpandedId(isExpanded ? null : item.id)}
                        className="p-1 rounded-md opacity-80 hover:opacity-100"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {hasSubItems && isExpanded && (
                    <div className="bg-white px-3 py-2 space-y-1 border-t border-slate-100">
                      {item.subItems!.map((sub) => {
                        const isSubActive = isActive && activeSubTab === sub.subTab;
                        return (
                          <button
                            key={`mob-sub-${sub.id}`}
                            type="button"
                            onClick={() => handleSubClick(item.id, sub.subTab)}
                            className={`w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center justify-between ${
                              isSubActive
                                ? 'bg-sky-50 text-sky-900 font-bold'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <span>{sub.label}</span>
                            {sub.subTab === 'review' && pendingReportsCount > 0 && (
                              <span className="text-[10px] font-bold px-1.5 rounded-full bg-amber-100 text-amber-800">
                                {pendingReportsCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
