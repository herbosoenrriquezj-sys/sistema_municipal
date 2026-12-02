import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  ChevronDown,
  Search,
  Pin,
  PinOff,
  Star,
  Sparkles,
  FolderKanban,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  NAV_SECTIONS,
  ALL_NAV_ITEMS,
  ROLES,
  NavTabId,
  NavItem,
  getRoleDefinition,
} from '../config/navigation';
import { ExecutiveSummary, Project } from '../types';

interface SidebarProps {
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
  isOpenMobile: boolean;
  setIsOpenMobile: (isOpen: boolean) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  onOpenCommandPalette: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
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
  isOpenMobile,
  setIsOpenMobile,
  isCollapsed,
  setIsCollapsed,
  onOpenCommandPalette,
}) => {
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [flyoutState, setFlyoutState] = useState<{
    item: NavItem;
    top: number;
    left: number;
  } | null>(null);
  const flyoutTimerRef = useRef<number | null>(null);
  const [isPeeking, setIsPeeking] = useState(false);

  const [hoverExpandEnabled, setHoverExpandEnabled] = useState<boolean>(() => {
    return localStorage.getItem('sgp_sidebar_hover_expand') === 'true';
  });

  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>(() => ({
    [currentTab]: true,
  }));

  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('sgp_collapsed_sections');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [pinnedTabs, setPinnedTabs] = useState<NavTabId[]>(() => {
    try {
      const saved = localStorage.getItem('sgp_pinned_tabs');
      return saved ? JSON.parse(saved) : ['dashboard', 'projects'];
    } catch {
      return ['dashboard', 'projects'];
    }
  });

  useEffect(() => {
    localStorage.setItem('sgp_sidebar_hover_expand', String(hoverExpandEnabled));
  }, [hoverExpandEnabled]);

  useEffect(() => {
    localStorage.setItem('sgp_collapsed_sections', JSON.stringify(collapsedSections));
  }, [collapsedSections]);

  useEffect(() => {
    localStorage.setItem('sgp_pinned_tabs', JSON.stringify(pinnedTabs));
  }, [pinnedTabs]);

  // Expandir automáticamente el submenú del módulo activo
  useEffect(() => {
    setExpandedMenus((prev) => ({ ...prev, [currentTab]: true }));
  }, [currentTab]);

  // Cerrar peek si se descolapsa manualmente
  useEffect(() => {
    if (!isCollapsed) setIsPeeking(false);
  }, [isCollapsed]);

  const currentRoleObj = getRoleDefinition(currentRole);

  // Determina si el sidebar se muestra visualmente expandido
  const showExpanded = !isCollapsed || isPeeking || isOpenMobile;

  const projectLightMap = useMemo(() => {
    const map: Record<string, 'green' | 'yellow' | 'red'> = {};
    summary?.areas_summary.forEach((area) => {
      area.projects_summary?.forEach((p) => {
        map[p.project_id] = p.traffic_light;
      });
    });
    return map;
  }, [summary]);

  const toggleSection = (sectionId: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const toggleSubMenu = (e: React.MouseEvent, itemId: NavTabId) => {
    e.stopPropagation();
    setExpandedMenus((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const togglePin = (e: React.MouseEvent, itemId: NavTabId) => {
    e.stopPropagation();
    setPinnedTabs((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const clearFlyoutTimer = () => {
    if (flyoutTimerRef.current !== null) {
      window.clearTimeout(flyoutTimerRef.current);
      flyoutTimerRef.current = null;
    }
  };

  const openFlyout = (item: NavItem, el: HTMLElement) => {
    clearFlyoutTimer();
    const rect = el.getBoundingClientRect();
    const maxTop = Math.max(12, window.innerHeight - 320);
    setFlyoutState({
      item,
      top: Math.min(rect.top, maxTop),
      left: rect.right,
    });
  };

  const scheduleFlyoutClose = () => {
    clearFlyoutTimer();
    flyoutTimerRef.current = window.setTimeout(() => {
      setFlyoutState(null);
    }, 120);
  };

  useEffect(() => {
    return () => clearFlyoutTimer();
  }, []);

  const handleNavClick = (item: NavItem) => {
    onNavigate(item.id);
    if (item.subItems && item.subItems.length > 0) {
      setExpandedMenus((prev) => ({ ...prev, [item.id]: true }));
    }
    setIsOpenMobile(false);
    setFlyoutState(null);
  };

  const handleSubNavClick = (tab: NavTabId, subTab: string) => {
    onNavigate(tab, subTab);
    setIsOpenMobile(false);
    setFlyoutState(null);
  };

  const handleProjectShortcutClick = (projectId: string) => {
    onSelectProject(projectId, 'edt');
    setIsOpenMobile(false);
    setFlyoutState(null);
  };

  const normalizedQuery = filterText.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return NAV_SECTIONS;
    return NAV_SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (item) =>
          item.label.toLowerCase().includes(normalizedQuery) ||
          item.description.toLowerCase().includes(normalizedQuery) ||
          item.subItems?.some((sub) => sub.label.toLowerCase().includes(normalizedQuery))
      ),
    })).filter((sec) => sec.items.length > 0);
  }, [normalizedQuery]);

  const matchingProjects = useMemo(() => {
    if (!normalizedQuery) return [];
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(normalizedQuery) ||
        p.code.toLowerCase().includes(normalizedQuery) ||
        p.location_name.toLowerCase().includes(normalizedQuery)
    );
  }, [projects, normalizedQuery]);

  const pinnedItems = useMemo(
    () =>
      pinnedTabs
        .map((id) => ALL_NAV_ITEMS.find((item) => item.id === id))
        .filter((item): item is NavItem => Boolean(item)),
    [pinnedTabs]
  );

  const renderBadge = (item: NavItem, isActive: boolean) => {
    if (item.badgeType === 'traffic_light') {
      const crit = summary?.critical_projects_count || 0;
      const dotClass =
        summary?.global_traffic_light === 'green'
          ? 'bg-emerald-400'
          : summary?.global_traffic_light === 'yellow'
          ? 'bg-amber-400'
          : 'bg-rose-400';

      return (
        <span className="flex items-center space-x-1.5">
          <span className={`w-2 h-2 rounded-full ${dotClass} animate-pulse`} />
          {crit > 0 ? (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                isActive ? 'bg-sky-700 text-white' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              }`}
            >
              {crit}
            </span>
          ) : (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                isActive ? 'bg-sky-700 text-sky-100' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {item.staticBadge}
            </span>
          )}
        </span>
      );
    }

    if (item.badgeType === 'projects_count') {
      return (
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
            isActive ? 'bg-sky-700 text-sky-100' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {projects.length}
        </span>
      );
    }

    if (item.badgeType === 'pending_reports') {
      if (pendingReportsCount > 0) {
        return (
          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold bg-amber-500 text-slate-950 shadow-sm">
            {pendingReportsCount}
          </span>
        );
      }
      return (
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
            isActive ? 'bg-sky-700 text-sky-100' : 'bg-slate-800 text-slate-400'
          }`}
        >
          GPS
        </span>
      );
    }

    if (item.staticBadge) {
      return (
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
            isActive ? 'bg-sky-700 text-sky-100' : 'bg-slate-800 text-slate-400'
          }`}
        >
          {item.staticBadge}
        </span>
      );
    }

    return null;
  };

  return (
    <>
      {/* Overlay oscuro para pantallas móviles */}
      {isOpenMobile && (
        <div
          onClick={() => setIsOpenMobile(false)}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Lateral Interactivo */}
      <aside
        onMouseEnter={() => {
          if (isCollapsed && hoverExpandEnabled && !isOpenMobile) {
            setIsPeeking(true);
          }
        }}
        onMouseLeave={() => {
          if (isPeeking) setIsPeeking(false);
          scheduleFlyoutClose();
        }}
        aria-label="Menú lateral principal"
        className={`fixed top-0 bottom-0 left-0 z-50 bg-slate-900 border-r border-slate-800 text-white flex flex-col transition-all duration-300 ease-in-out shadow-2xl ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${showExpanded ? 'w-72 lg:w-[272px]' : 'w-72 lg:w-[78px]'}`}
      >
        {/* Botón flotante de colapsar/expandir en el borde derecho (sin colisionar con el logo) */}
        <button
          type="button"
          onClick={() => {
            setIsPeeking(false);
            setIsCollapsed(!isCollapsed);
          }}
          className="hidden lg:flex items-center justify-center w-7 h-7 rounded-full bg-slate-800 hover:bg-sky-600 text-slate-300 hover:text-white border border-slate-600 hover:border-sky-400 shadow-lg transition-all absolute -right-3.5 top-5 z-50"
          title={`${isCollapsed ? 'Expandir' : 'Contraer'} menú lateral (Ctrl+B)`}
          aria-label={isCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        {/* Cabecera del Sidebar */}
        <div
          className={`h-[70px] flex items-center border-b border-slate-800 flex-shrink-0 ${
            showExpanded ? 'px-3.5 justify-between gap-2' : 'px-0 justify-center'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`flex items-center overflow-hidden text-left group ${
              showExpanded ? 'space-x-2.5 min-w-0 flex-1' : 'justify-center'
            }`}
            title={tenantName || 'Ir al Tablero General'}
          >
            {showExpanded ? (
              <>
                <BrandLogo
                  variant="sidebar"
                  className="group-hover:scale-[1.02] transition-transform"
                />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 font-bold inline-block">
                    POA 2026
                  </span>
                  <p className="text-[11px] text-slate-300 font-semibold truncate mt-1">
                    {(tenantName || 'G.A.M. Sucre').replace(
                      /^Gobierno Autónomo Municipal de\s+/i,
                      'G.A.M. '
                    )}
                  </p>
                </div>
              </>
            ) : (
              <BrandLogo
                variant="icon"
                className="group-hover:scale-105 transition-transform"
              />
            )}
          </button>

          {/* Toggle de Auto-Expansión al pasar el cursor (solo visible expandido en desktop) */}
          {showExpanded && !isOpenMobile && (
            <button
              type="button"
              onClick={() => setHoverExpandEnabled((prev) => !prev)}
              className={`hidden lg:flex items-center justify-center w-7 h-7 rounded-lg border transition-colors flex-shrink-0 ${
                hoverExpandEnabled
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title={
                hoverExpandEnabled
                  ? 'Auto-expansión al pasar el cursor activada'
                  : 'Activar auto-expansión al pasar el cursor (cuando está contraído)'
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Botón cerrar en móvil */}
          <button
            type="button"
            onClick={() => setIsOpenMobile(false)}
            className="lg:hidden text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Cerrar menú lateral"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Buscador Rápido dentro del Sidebar */}
        <div className={`px-3 pt-3 pb-1 flex-shrink-0 ${showExpanded ? '' : 'flex justify-center'}`}>
          {showExpanded ? (
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filtrar menú u obra..."
                className="w-full bg-slate-800/80 hover:bg-slate-800 focus:bg-slate-950 text-xs text-white placeholder:text-slate-400 pl-8 pr-14 py-2 rounded-xl border border-slate-700/80 focus:border-sky-500 focus:outline-none transition-colors"
              />
              {filterText ? (
                <button
                  type="button"
                  onClick={() => setFilterText('')}
                  className="absolute right-2.5 text-slate-400 hover:text-white p-0.5"
                  title="Limpiar filtro"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  className="absolute right-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-700/80 text-slate-300 hover:bg-sky-600 hover:text-white transition-colors"
                  title="Abrir búsqueda global (Ctrl+K)"
                >
                  Ctrl+K
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="w-11 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 flex items-center justify-center transition-colors"
              title="Buscar módulo u obra (Ctrl+K)"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Lista de Navegación Interactiva */}
        <div className="flex-1 overflow-y-auto py-3 px-3 space-y-5 scrollbar-none no-scrollbar">
          {/* Sección de Accesos Fijados */}
          {showExpanded && !normalizedQuery && pinnedItems.length > 0 && (
            <div className="space-y-1">
              {showExpanded ? (
                <div className="px-2.5 pb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-400/90">
                  <span className="flex items-center space-x-1">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>Accesos Fijados</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{pinnedItems.length}</span>
                </div>
              ) : (
                <div className="flex justify-center pb-1">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400 opacity-75" />
                </div>
              )}

              <div className={showExpanded ? 'grid grid-cols-2 gap-1.5' : 'space-y-1'}>
                {pinnedItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return showExpanded ? (
                    <button
                      key={`pin-${item.id}`}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                        isActive
                          ? 'bg-sky-600/20 border-sky-500/50 text-sky-200'
                          : 'bg-slate-800/50 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center space-x-1.5 truncate">
                        <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                        <span className="truncate">{item.shortLabel}</span>
                      </span>
                      <span
                        onClick={(e) => togglePin(e, item.id)}
                        title="Quitar de fijados"
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-400 ml-1"
                      >
                        <PinOff className="w-3 h-3" />
                      </span>
                    </button>
                  ) : null;
                })}
              </div>
              {showExpanded && <div className="pt-2 border-b border-slate-800/80" />}
            </div>
          )}

          {/* Secciones Principales (Acordeón + Submenús + Flyouts) */}
          {filteredSections.map((sec, secIdx) => {
            const isSecCollapsed = !normalizedQuery && collapsedSections[sec.id];

            return (
              <div key={sec.id} className="space-y-1">
                {showExpanded ? (
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.id)}
                    className="w-full px-2.5 pb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors group"
                  >
                    <span>{sec.title}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 transition-transform duration-200 ${
                        isSecCollapsed ? '-rotate-90' : ''
                      }`}
                    />
                  </button>
                ) : (
                  secIdx > 0 && <div className="my-2 border-t border-slate-800" />
                )}

                {(!isSecCollapsed || !showExpanded) &&
                  sec.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentTab === item.id;
                    const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
                    const isMenuExpanded =
                      Boolean(normalizedQuery) || Boolean(expandedMenus[item.id]);
                    const isPinned = pinnedTabs.includes(item.id);

                    return (
                      <div
                        key={item.id}
                        className="relative"
                        onMouseEnter={(e) => {
                          if (!showExpanded) openFlyout(item, e.currentTarget);
                        }}
                        onMouseLeave={() => {
                          if (!showExpanded) scheduleFlyoutClose();
                        }}
                      >
                        {/* Botón Principal del Módulo */}
                        <div
                          className={`group relative flex items-center rounded-xl transition-all duration-150 ${
                            isActive
                              ? 'bg-sky-600 text-white shadow-md shadow-sky-900/40'
                              : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                          }`}
                        >
                          {/* Indicador lateral activo */}
                          {isActive && (
                            <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-sky-200" />
                          )}

                          <button
                            type="button"
                            onClick={() => handleNavClick(item)}
                            className={`flex-1 flex items-center min-w-0 ${
                              showExpanded ? 'space-x-3 px-3 py-2.5' : 'justify-center p-3'
                            }`}
                          >
                            <Icon
                              className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                                isActive
                                  ? 'text-white'
                                  : 'text-slate-400 group-hover:text-sky-400'
                              }`}
                            />

                            {showExpanded && (
                              <div className="flex-1 text-left flex items-center justify-between text-xs min-w-0 gap-1.5">
                                <span className={`truncate ${isActive ? 'font-bold' : 'font-medium'}`}>
                                  {item.label}
                                </span>
                                {renderBadge(item, isActive)}
                              </div>
                            )}
                          </button>

                          {/* Acciones rápidas en fila expandida: Fijar + Expandir submenú */}
                          {showExpanded && (
                            <div className="flex items-center pr-1.5 space-x-0.5">
                              <button
                                type="button"
                                onClick={(e) => togglePin(e, item.id)}
                                title={isPinned ? 'Quitar de accesos fijados' : 'Fijar en accesos rápidos'}
                                className={`p-1 rounded-md transition-opacity ${
                                  isPinned
                                    ? 'text-amber-300 opacity-90 hover:opacity-100'
                                    : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-300'
                                }`}
                              >
                                <Pin className="w-3 h-3" />
                              </button>

                              {hasSubItems && (
                                <button
                                  type="button"
                                  onClick={(e) => toggleSubMenu(e, item.id)}
                                  aria-label={`Alternar submenú de ${item.label}`}
                                  className={`p-1 rounded-md transition-colors ${
                                    isActive
                                      ? 'text-sky-100 hover:bg-sky-700'
                                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                                  }`}
                                >
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                      isMenuExpanded ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Submenú Anidado Interactivo (cuando está expandido) */}
                        {showExpanded && hasSubItems && isMenuExpanded && (
                          <div className="mt-1 ml-5 pl-3 border-l border-slate-700/80 space-y-0.5 animate-fadeIn">
                            {item.subItems!.map((sub) => {
                              const isSubActive = isActive && activeSubTab === sub.subTab;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => handleSubNavClick(item.id, sub.subTab)}
                                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition-all ${
                                    isSubActive
                                      ? 'bg-sky-500/20 text-sky-200 font-bold border border-sky-500/30'
                                      : 'text-slate-400 hover:text-white hover:bg-slate-800/70 font-medium'
                                  }`}
                                >
                                  <span className="flex items-center space-x-2 truncate">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                        isSubActive ? 'bg-sky-400' : 'bg-slate-600'
                                      }`}
                                    />
                                    <span className="truncate">{sub.label}</span>
                                  </span>

                                  {sub.subTab === 'review' && pendingReportsCount > 0 && (
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 ml-1">
                                      {pendingReportsCount}
                                    </span>
                                  )}
                                </button>
                              );
                            })}

                            {/* Accesos directos a obras dentro de Proyectos & EDT */}
                            {item.id === 'projects' && projects.length > 0 && !normalizedQuery && (
                              <div className="pt-1.5 mt-1.5 border-t border-slate-800/90 space-y-0.5">
                                <div className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                  Obras Activas ({projects.length})
                                </div>
                                {projects.slice(0, 4).map((proj) => {
                                  const light = projectLightMap[proj.id];
                                  const isProjSelected = isActive && selectedProjectId === proj.id;
                                  return (
                                    <button
                                      key={proj.id}
                                      type="button"
                                      onClick={() => handleProjectShortcutClick(proj.id)}
                                      className={`w-full text-left px-2 py-1 rounded-md text-[11px] flex items-center space-x-2 transition-colors ${
                                        isProjSelected
                                          ? 'bg-slate-800 text-sky-300 font-semibold'
                                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                                      }`}
                                      title={proj.name}
                                    >
                                      <span
                                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                          light === 'green'
                                            ? 'bg-emerald-400'
                                            : light === 'yellow'
                                            ? 'bg-amber-400'
                                            : light === 'red'
                                            ? 'bg-rose-400'
                                            : 'bg-slate-500'
                                        }`}
                                      />
                                      <span className="font-mono text-[10px] text-slate-500 flex-shrink-0">
                                        {proj.code.replace('PRY-2026-', '')}
                                      </span>
                                      <span className="truncate">{proj.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            );
          })}

          {/* Resultados rápidos de Obras al filtrar en el Sidebar */}
          {showExpanded && normalizedQuery && matchingProjects.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-800">
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                <FolderKanban className="w-3 h-3" />
                <span>Obras Encontradas ({matchingProjects.length})</span>
              </div>
              {matchingProjects.map((proj) => (
                <button
                  key={`search-proj-${proj.id}`}
                  type="button"
                  onClick={() => {
                    handleProjectShortcutClick(proj.id);
                    setFilterText('');
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-xs transition-colors"
                >
                  <div className="flex items-center space-x-1.5">
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        projectLightMap[proj.id] === 'green'
                          ? 'bg-emerald-400'
                          : projectLightMap[proj.id] === 'yellow'
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                    />
                    <span className="font-mono text-[10px] text-sky-400 font-bold">{proj.code}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-200 truncate mt-0.5">
                    {proj.name}
                  </p>
                </button>
              ))}
            </div>
          )}

          {showExpanded && normalizedQuery && filteredSections.length === 0 && matchingProjects.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              Sin coincidencias para "{filterText}"
            </div>
          )}
        </div>

        {/* Tarjeta de Perfil y Selector de Rol Institucional */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/70 flex-shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setRoleDropdownOpen((prev) => !prev)}
              className={`w-full flex items-center rounded-xl hover:bg-slate-800 transition-colors ${
                !showExpanded ? 'justify-center p-2' : 'p-2 space-x-3'
              }`}
              title="Cambiar perfil de usuario institucional"
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-sm border border-white/10 ${currentRoleObj.accentClass}`}
              >
                {currentRoleObj.initials}
              </div>

              {showExpanded && (
                <div className="min-w-0 text-left flex-1">
                  <span className="font-bold text-xs text-white truncate block">
                    {currentRoleObj.label}
                  </span>
                  <span className="text-[10px] text-emerald-400 font-medium truncate flex items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                    Sesión Activa
                  </span>
                </div>
              )}

              {showExpanded && (
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 flex-shrink-0 ml-1 transition-transform ${
                    roleDropdownOpen ? 'rotate-180 text-white' : ''
                  }`}
                />
              )}
            </button>

            {/* Menú Desplegable Flotante de Roles */}
            {roleDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-50"
                  onClick={() => setRoleDropdownOpen(false)}
                />
                <div
                  className={`absolute bottom-full mb-2 bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 py-1.5 z-50 text-xs animate-popIn ${
                    !showExpanded ? 'left-full ml-3 w-64' : 'left-0 right-0 w-64'
                  }`}
                >
                  <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Cambiar Perfil Institucional
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {ROLES.map((r) => {
                      const isSelected = r.key === currentRole;
                      return (
                        <button
                          key={r.key}
                          type="button"
                          onClick={() => {
                            setCurrentRole(r.key);
                            setRoleDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 transition-colors ${
                            isSelected ? 'bg-sky-50 text-sky-900 font-bold' : 'text-slate-700'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-semibold text-slate-900 truncate">{r.label}</div>
                            <div className="text-[10px] text-slate-500 truncate">{r.roleDesc}</div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-sky-600 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Flyout Interactivo Flotante (renderizado fuera de overflow-y-auto para evitar recorte horizontal) */}
      {!showExpanded && flyoutState && (
        <div
          className="hidden lg:block fixed pl-2.5 z-[60]"
          style={{ top: `${flyoutState.top}px`, left: `${flyoutState.left}px` }}
          onMouseEnter={clearFlyoutTimer}
          onMouseLeave={scheduleFlyoutClose}
        >
          <div className="w-64 bg-slate-950 text-white rounded-xl shadow-2xl border border-slate-700/90 py-2 animate-flyoutIn">
            <button
              type="button"
              onClick={() => handleNavClick(flyoutState.item)}
              className="w-full text-left px-3.5 py-2 border-b border-slate-800 hover:bg-slate-900 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-white">{flyoutState.item.label}</span>
                <span className="text-[10px] font-mono text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded border border-sky-500/20">
                  Alt+{flyoutState.item.shortcut}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                {flyoutState.item.description}
              </p>
            </button>

            {flyoutState.item.subItems && flyoutState.item.subItems.length > 0 && (
              <div className="py-1.5 px-1.5 space-y-0.5">
                {flyoutState.item.subItems.map((sub) => {
                  const isSubActive =
                    currentTab === flyoutState.item.id && activeSubTab === sub.subTab;
                  return (
                    <button
                      key={`fly-sub-${sub.id}`}
                      type="button"
                      onClick={() => handleSubNavClick(flyoutState.item.id, sub.subTab)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition-colors ${
                        isSubActive
                          ? 'bg-sky-600 text-white font-bold'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{sub.label}</span>
                      {sub.subTab === 'review' && pendingReportsCount > 0 && (
                        <span className="text-[10px] font-bold px-1.5 rounded-full bg-amber-500 text-slate-950">
                          {pendingReportsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {flyoutState.item.id === 'projects' && projects.length > 0 && (
              <div className="border-t border-slate-800 mt-1 pt-1.5 px-1.5 space-y-0.5">
                <div className="px-2 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Ir directo a obra
                </div>
                {projects.slice(0, 3).map((proj) => (
                  <button
                    key={`fly-${proj.id}`}
                    type="button"
                    onClick={() => handleProjectShortcutClick(proj.id)}
                    className="w-full text-left px-2 py-1 rounded-md text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white flex items-center space-x-2"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                        projectLightMap[proj.id] === 'green'
                          ? 'bg-emerald-400'
                          : projectLightMap[proj.id] === 'yellow'
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                    />
                    <span className="truncate">{proj.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
