import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { RoleSelector, NotificationsPopover, LayoutSwitcher } from './components/MenuUtilities';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { ProjectsView } from './components/ProjectsView';
import { FieldReportingView } from './components/FieldReportingView';
import { StrategicView } from './components/StrategicView';
import { OfficialReportView } from './components/OfficialReportView';
import { MunicipalMapView } from './components/MunicipalMapView';
import { CitizenPortalView } from './components/CitizenPortalView';
import {
  dashboardService,
  projectService,
  authService,
  trackingService,
} from './services/api';
import { ExecutiveSummary, Project } from './types';
import {
  ALL_NAV_ITEMS,
  TAB_LABELS,
  NavTabId,
  getRoleDefinition,
  getSubItemLabel,
} from './config/navigation';
import {
  Loader2,
  Menu,
  Search,
  RefreshCw,
  ChevronRight,
  Activity,
  Layers,
  MapPin,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<NavTabId>('dashboard');
  const [activeSubTab, setActiveSubTab] = useState<string | null>(null);
  const [navTrigger, setNavTrigger] = useState<number>(0);

  const [currentRole, setCurrentRole] = useState<string>('alcalde');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  // Estados persistentes de barra de menú
  const [layoutStyle, setLayoutStyle] = useState<'sidebar' | 'topbar'>(() => {
    const saved = localStorage.getItem('sgp_layout_style');
    return saved === 'topbar' ? 'topbar' : 'sidebar';
  });
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sgp_sidebar_collapsed') === 'true';
  });
  const [isOpenMobile, setIsOpenMobile] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);

  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [pendingReportsCount, setPendingReportsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('sgp_layout_style', layoutStyle);
  }, [layoutStyle]);

  useEffect(() => {
    localStorage.setItem('sgp_sidebar_collapsed', String(isCollapsed));
  }, [isCollapsed]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const loadData = useCallback(async (roleToUse = currentRole, silent = false) => {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const roleObj = getRoleDefinition(roleToUse);
      await authService.login(roleObj.email, 'admin123');
      const [sumData, projData, pendingData] = await Promise.all([
        dashboardService.getExecutiveSummary(),
        projectService.getProjects(),
        trackingService.getPendingReports(),
      ]);
      setSummary(sumData);
      setProjects(projData);
      setPendingReportsCount(Array.isArray(pendingData) ? pendingData.length : 0);
    } catch (err) {
      console.error('Error cargando datos del sistema:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentRole]);

  useEffect(() => {
    loadData(currentRole);
  }, [currentRole, loadData]);

  const handleNavigate = useCallback((tab: NavTabId, subTab?: string) => {
    setCurrentTab(tab);
    setActiveSubTab(subTab || null);
    setNavTrigger((prev) => prev + 1);
  }, []);

  const handleSelectProject = useCallback(
    (projectId: string, subTab: 'edt' | 'gantt' | 'scurve' | 'contract' = 'edt') => {
      setSelectedProjectId(projectId);
      setCurrentTab('projects');
      setActiveSubTab(subTab);
      setNavTrigger((prev) => prev + 1);
    },
    []
  );

  const handleRoleChange = useCallback(
    (newRole: string) => {
      setCurrentRole(newRole);
      const roleDef = getRoleDefinition(newRole);
      showToast(`Perfil activo: ${roleDef.label}`);
    },
    [showToast]
  );

  // Atajos de teclado globales para menú interactivo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && layoutStyle === 'sidebar') {
        e.preventDefault();
        setIsCollapsed((prev) => !prev);
        return;
      }

      if (!isTyping && e.altKey && !e.ctrlKey && !e.metaKey) {
        const match = ALL_NAV_ITEMS.find((item) => item.shortcut === e.key);
        if (match) {
          e.preventDefault();
          handleNavigate(match.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [layoutStyle, handleNavigate]);

  // Resolver sub-pestañas para StrategicView
  const strategicMainTab: 'formas' | 'tree' | 'formulas' | undefined =
    currentTab === 'strategic' && activeSubTab
      ? activeSubTab.startsWith('formas:')
        ? 'formas'
        : (activeSubTab as 'tree' | 'formulas')
      : undefined;

  const strategicForma: 'forma1' | 'forma2' | 'forma3' | undefined =
    currentTab === 'strategic' && activeSubTab?.startsWith('formas:')
      ? (activeSubTab.split(':')[1] as 'forma1' | 'forma2' | 'forma3')
      : undefined;

  const currentNavItem = ALL_NAV_ITEMS.find((item) => item.id === currentTab);
  const activeSubLabel = getSubItemLabel(currentTab, activeSubTab);

  return (
    <div className="min-h-screen bg-slate-50 flex selection:bg-sky-500 selection:text-white">
      {/* Paleta de Comandos Rápida (Ctrl+K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        projects={projects}
        summary={summary}
        currentRole={currentRole}
        layoutStyle={layoutStyle}
        isCollapsed={isCollapsed}
        onNavigate={handleNavigate}
        onSelectProject={(projId) => handleSelectProject(projId, 'edt')}
        onChangeRole={handleRoleChange}
        onToggleLayout={() =>
          setLayoutStyle((prev) => (prev === 'sidebar' ? 'topbar' : 'sidebar'))
        }
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        onRefresh={() => loadData(currentRole, true)}
      />

      {/* 1. MODO SIDEBAR (MENÚ LATERAL INTERACTIVO) */}
      {layoutStyle === 'sidebar' && (
        <Sidebar
          currentTab={currentTab}
          activeSubTab={activeSubTab}
          onNavigate={handleNavigate}
          onSelectProject={handleSelectProject}
          selectedProjectId={selectedProjectId}
          currentRole={currentRole}
          setCurrentRole={handleRoleChange}
          tenantName={summary?.institution_name || 'Gobierno Autónomo Municipal de Sucre'}
          projects={projects}
          summary={summary}
          pendingReportsCount={pendingReportsCount}
          isOpenMobile={isOpenMobile}
          setIsOpenMobile={setIsOpenMobile}
          isCollapsed={isCollapsed}
          setIsCollapsed={setIsCollapsed}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        />
      )}

      {/* 2. CONTENEDOR PRINCIPAL */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          layoutStyle === 'sidebar'
            ? isCollapsed
              ? 'lg:ml-[78px]'
              : 'lg:ml-[272px]'
            : 'ml-0'
        }`}
      >
        {/* ENCABEZADO SUPERIOR SEGÚN MODO SELECCIONADO */}
        {layoutStyle === 'sidebar' ? (
          <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-30 shadow-sm">
            <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
              <div className="h-16 flex items-center justify-between gap-2 sm:gap-3">
                {/* Lado Izquierdo: Botón Menú Móvil + Breadcrumb Interactivo */}
                <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setIsOpenMobile(true)}
                    className="lg:hidden p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex-shrink-0"
                    title="Abrir menú de navegación"
                    aria-label="Abrir menú de navegación"
                  >
                    <Menu className="w-5 h-5" />
                  </button>

                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1 truncate">
                      <button
                        type="button"
                        onClick={() => handleNavigate('dashboard')}
                        className="hover:text-sky-700 transition-colors uppercase tracking-wider"
                      >
                        Sucre · POA 2026
                      </button>
                      <ChevronRight className="w-3 h-3 text-slate-300 flex-shrink-0" />
                      <button
                        type="button"
                        onClick={() => handleNavigate(currentTab)}
                        className="text-slate-600 hover:text-sky-700 transition-colors truncate"
                      >
                        {currentNavItem?.label || 'Módulo'}
                      </button>
                      {activeSubLabel && (
                        <>
                          <ChevronRight className="w-3 h-3 text-slate-300 flex-shrink-0 hidden sm:inline" />
                          <span className="text-sky-700 font-bold truncate hidden sm:inline">
                            {activeSubLabel}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                      {TAB_LABELS[currentTab] || 'SGP Municipal'}
                    </h2>
                  </div>
                </div>

                {/* Lado Derecho: Buscador, Refrescar, Alertas, Switcher de Layout y Rol */}
                <div className="flex items-center space-x-1.5 sm:space-x-2.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setCommandPaletteOpen(true)}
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
                    onClick={() => setCommandPaletteOpen(true)}
                    className="md:hidden p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600"
                    aria-label="Buscar módulo u obra"
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => loadData(currentRole, true)}
                    className="hidden sm:flex p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
                    title="Sincronizar datos municipales"
                    aria-label="Sincronizar datos municipales"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-sky-600' : ''}`} />
                  </button>

                  <NotificationsPopover
                    summary={summary}
                    pendingReportsCount={pendingReportsCount}
                    onSelectProject={(projId) => handleSelectProject(projId, 'edt')}
                    onNavigate={handleNavigate}
                  />

                  <LayoutSwitcher layoutStyle={layoutStyle} onChangeLayout={setLayoutStyle} />

                  <RoleSelector
                    currentRole={currentRole}
                    onChangeRole={handleRoleChange}
                    variant="compact"
                  />
                </div>
              </div>
            </div>
          </header>
        ) : (
          /* MODO BARRA SUPERIOR INTERACTIVA */
          <Navbar
            currentTab={currentTab}
            activeSubTab={activeSubTab}
            onNavigate={handleNavigate}
            onSelectProject={handleSelectProject}
            selectedProjectId={selectedProjectId}
            currentRole={currentRole}
            setCurrentRole={handleRoleChange}
            tenantName={summary?.institution_name || 'Gobierno Autónomo Municipal de Sucre'}
            projects={projects}
            summary={summary}
            pendingReportsCount={pendingReportsCount}
            layoutStyle={layoutStyle}
            onChangeLayout={setLayoutStyle}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onRefresh={() => loadData(currentRole, true)}
            isRefreshing={refreshing}
          />
        )}

        {/* Toast flotante de cambio de rol / confirmación */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center space-x-2 animate-popIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* 3. CONTENIDO PRINCIPAL */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
          {loading && !summary ? (
            <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-3">
              <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
              <p className="text-sm font-semibold text-slate-500">
                Conectando con la base de datos municipal...
              </p>
            </div>
          ) : (
            <>
              {currentTab === 'dashboard' && summary && (
                <ExecutiveDashboard
                  summary={summary}
                  onSelectProject={(projId) => handleSelectProject(projId, 'edt')}
                  onNavigateToReport={() => handleNavigate('report')}
                />
              )}

              {currentTab === 'projects' && (
                <ProjectsView
                  projects={projects}
                  onRefresh={() => loadData(currentRole, true)}
                  selectedProjectId={selectedProjectId}
                  initialSubTab={
                    activeSubTab === 'edt' ||
                    activeSubTab === 'gantt' ||
                    activeSubTab === 'scurve' ||
                    activeSubTab === 'contract'
                      ? activeSubTab
                      : undefined
                  }
                  navTrigger={navTrigger}
                  onSubTabChange={(sub) => setActiveSubTab(sub)}
                  onProjectFocus={(id) => setSelectedProjectId(id)}
                />
              )}

              {currentTab === 'field' && (
                <FieldReportingView
                  projects={projects}
                  currentRole={currentRole}
                  onRefresh={() => loadData(currentRole, true)}
                  initialSubTab={
                    activeSubTab === 'submit' || activeSubTab === 'review'
                      ? activeSubTab
                      : undefined
                  }
                  navTrigger={navTrigger}
                  onSubTabChange={(sub) => setActiveSubTab(sub)}
                />
              )}

              {currentTab === 'strategic' && (
                <StrategicView
                  onSelectProject={(projId) => handleSelectProject(projId, 'edt')}
                  initialMainTab={strategicMainTab}
                  initialForma={strategicForma}
                  navTrigger={navTrigger}
                  onSubTabChange={(sub) => setActiveSubTab(sub)}
                />
              )}

              {currentTab === 'map' && (
                <MunicipalMapView
                  projects={projects}
                  summary={summary}
                  onSelectProject={(projId) => handleSelectProject(projId, 'edt')}
                />
              )}

              {currentTab === 'report' && (
                <OfficialReportView onBack={() => handleNavigate('dashboard')} />
              )}

              {currentTab === 'citizen' && (
                <CitizenPortalView
                  currentRole={currentRole}
                  initialSubTab={
                    activeSubTab === 'projects' || activeSubTab === 'inquiries'
                      ? activeSubTab
                      : undefined
                  }
                  navTrigger={navTrigger}
                  onSubTabChange={(sub) => setActiveSubTab(sub)}
                />
              )}
            </>
          )}
        </main>

        {/* 4. PIE DE PÁGINA INSTITUCIONAL */}
        <footer
          className={`bg-white border-t border-slate-200 py-6 mt-12 ${
            layoutStyle === 'sidebar' ? 'pb-20 md:pb-6' : ''
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
            <p>
              <strong>SGP Municipal SaaS</strong> · Sistema de Gerencia de Proyectos y Planificación
              Estratégica.
            </p>
            <p className="text-slate-400">
              Gobierno Autónomo Municipal de Sucre, Chuquisaca · Todos los derechos reservados ©{' '}
              {new Date().getFullYear()}
            </p>
          </div>
        </footer>

        {/* Barra Inferior Móvil de Acceso Rápido (en modo Sidebar) */}
        {layoutStyle === 'sidebar' && (
          <nav
            aria-label="Acceso rápido móvil"
            className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg px-2 py-1.5 flex items-center justify-around"
          >
            {[
              { id: 'dashboard' as NavTabId, label: 'Tablero', icon: Activity },
              { id: 'projects' as NavTabId, label: 'Obras', icon: Layers },
              { id: 'map' as NavTabId, label: 'GIS', icon: MapPin },
              { id: 'field' as NavTabId, label: 'Campo', icon: Smartphone },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={`dock-${item.id}`}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold transition-colors ${
                    isActive ? 'text-sky-700 bg-sky-50' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-sky-600' : ''}`} />
                  <span>{item.label}</span>
                  {item.id === 'field' && pendingReportsCount > 0 && (
                    <span className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsOpenMobile(true)}
              className="flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-4 h-4 mb-0.5" />
              <span>Menú</span>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
};

export default App;
