import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { BrandLogo } from './components/BrandLogo';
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
  NavTabId,
  getRoleDefinition,
} from './config/navigation';
import {
  Loader2,
  Menu,
  Search,
  Activity,
  Layers,
  MapPin,
  Smartphone,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<NavTabId>('dashboard');
  const [activeSubTab, setActiveSubTab] = useState<string | null>(null);
  const [navTrigger, setNavTrigger] = useState<number>(0);

  const [currentRole, setCurrentRole] = useState<string>('alcalde');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('sgp_theme');
    return saved === 'light' ? 'light' : 'dark';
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
    localStorage.setItem('sgp_theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('sgp_sidebar_collapsed', String(isCollapsed));
  }, [isCollapsed]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const loadData = useCallback(
    async (roleToUse = currentRole, silent = false) => {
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
    },
    [currentRole]
  );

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

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Atajos de teclado globales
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

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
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
  }, [handleNavigate]);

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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070d19] text-slate-900 dark:text-slate-100 flex selection:bg-sky-500 selection:text-white transition-colors duration-200">
      {/* Paleta de Comandos Rápida (Ctrl+K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        projects={projects}
        summary={summary}
        currentRole={currentRole}
        theme={theme}
        isCollapsed={isCollapsed}
        onNavigate={handleNavigate}
        onSelectProject={(projId) => handleSelectProject(projId, 'edt')}
        onChangeRole={handleRoleChange}
        onToggleTheme={toggleTheme}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        onRefresh={() => loadData(currentRole, true)}
      />

      {/* Única Barra de Menú Lateral */}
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
        theme={theme}
        onToggleTheme={toggleTheme}
        onRefresh={() => loadData(currentRole, true)}
        isRefreshing={refreshing}
      />

      {/* Contenedor Principal (sin barra superior en escritorio) */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          isCollapsed ? 'lg:ml-[78px]' : 'lg:ml-[276px]'
        }`}
      >
        {/* Control compacto solo para móviles/tablets (< lg) para abrir el menú lateral */}
        <div className="lg:hidden sticky top-0 z-30 bg-white/95 dark:bg-[#0b1324]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#182640] px-3 py-2 flex items-center justify-between print:hidden">
          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={() => setIsOpenMobile(true)}
              className="p-2 rounded-lg bg-slate-100 dark:bg-[#16243e] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#223556]"
              aria-label="Abrir menú lateral"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo variant="navbar" className="!h-9 !w-[84px]" />
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="p-2 rounded-lg bg-slate-100 dark:bg-[#16243e] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#223556]"
              aria-label="Buscar"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-slate-100 dark:bg-[#16243e] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#223556]"
              aria-label="Cambiar tema"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-sky-600" />
              )}
            </button>
          </div>
        </div>

        {/* Toast flotante de cambio de rol */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 bg-[#0b1324] text-white px-4 py-2.5 rounded-xl shadow-2xl border border-[#243656] text-xs font-semibold flex items-center space-x-2 animate-popIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Contenido Principal */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6">
          {loading && !summary ? (
            <div className="flex flex-col items-center justify-center min-h-[55vh] space-y-3">
              <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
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

        {/* Pie de Página Institucional */}
        <footer className="bg-white dark:bg-[#0b1324] border-t border-slate-200 dark:border-[#182640] py-5 mt-10 pb-20 md:pb-5 print:hidden transition-colors">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
            <p>
              <strong className="text-slate-800 dark:text-slate-200">SGP Municipal SaaS</strong> ·
              Sistema de Gerencia de Proyectos y Planificación Estratégica.
            </p>
            <p className="text-slate-400 dark:text-slate-500">
              Gobierno Autónomo Municipal de Sucre, Chuquisaca · Todos los derechos reservados ©{' '}
              {new Date().getFullYear()}
            </p>
          </div>
        </footer>

        {/* Barra Inferior Móvil de Acceso Rápido */}
        <nav
          aria-label="Acceso rápido móvil"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0b1324]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#182640] shadow-lg px-2 py-1.5 flex items-center justify-around print:hidden"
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
                  isActive
                    ? 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-0.5 ${isActive ? 'text-sky-600 dark:text-sky-400' : ''}`}
                />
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
            className="flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            <Menu className="w-4 h-4 mb-0.5" />
            <span>Menú</span>
          </button>
        </nav>
      </div>
    </div>
  );
};

export default App;
