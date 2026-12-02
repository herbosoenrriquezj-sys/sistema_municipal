import {
  Activity,
  Layers,
  MapPin,
  Smartphone,
  Compass,
  FileText,
  ShieldCheck,
  LucideIcon,
} from 'lucide-react';

export type NavTabId =
  | 'dashboard'
  | 'projects'
  | 'map'
  | 'field'
  | 'strategic'
  | 'report'
  | 'citizen';

export type RoleKey =
  | 'alcalde'
  | 'director_area'
  | 'responsable_proyecto'
  | 'supervisor_fiscal'
  | 'planificacion'
  | 'control_social';

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  shortLabel: string;
  initials: string;
  email: string;
  roleDesc: string;
  defaultTab: NavTabId;
  accentClass: string;
}

export interface NavSubItem {
  id: string;
  label: string;
  subTab: string;
  description?: string;
}

export interface NavItem {
  id: NavTabId;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  shortcut: string;
  staticBadge?: string;
  badgeType?: 'traffic_light' | 'projects_count' | 'pending_reports' | 'static';
  subItems?: NavSubItem[];
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const ROLES: RoleDefinition[] = [
  {
    key: 'alcalde',
    label: 'Alcalde Municipal',
    shortLabel: 'Alcalde',
    initials: 'AM',
    email: 'alcalde@sgp.gob',
    roleDesc: 'Máxima Autoridad Ejecutiva (M.A.E.)',
    defaultTab: 'dashboard',
    accentClass: 'bg-sky-600 text-white',
  },
  {
    key: 'director_area',
    label: 'Director de Obras Públicas',
    shortLabel: 'Director',
    initials: 'DO',
    email: 'director.obras@sgp.gob',
    roleDesc: 'Secretaría Municipal Técnica',
    defaultTab: 'projects',
    accentClass: 'bg-indigo-600 text-white',
  },
  {
    key: 'responsable_proyecto',
    label: 'Residente de Obra',
    shortLabel: 'Residente',
    initials: 'RO',
    email: 'responsable.obras@sgp.gob',
    roleDesc: 'Ingeniero Responsable Técnico',
    defaultTab: 'field',
    accentClass: 'bg-emerald-600 text-white',
  },
  {
    key: 'supervisor_fiscal',
    label: 'Fiscal de Obras / Supervisor',
    shortLabel: 'Fiscal',
    initials: 'FO',
    email: 'supervisor.fiscal@sgp.gob',
    roleDesc: 'Fiscalización y Aprobación',
    defaultTab: 'field',
    accentClass: 'bg-amber-600 text-white',
  },
  {
    key: 'planificacion',
    label: 'Dirección de Planificación',
    shortLabel: 'Planificación',
    initials: 'DP',
    email: 'planificacion@sgp.gob',
    roleDesc: 'Formulación PTDI / PEI / POA',
    defaultTab: 'strategic',
    accentClass: 'bg-violet-600 text-white',
  },
  {
    key: 'control_social',
    label: 'Control Social / Juntas Vecinales',
    shortLabel: 'Control Social',
    initials: 'CS',
    email: 'supervisor.fiscal@sgp.gob',
    roleDesc: 'Participación Ciudadana (Ley 341)',
    defaultTab: 'citizen',
    accentClass: 'bg-teal-600 text-white',
  },
];

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'obras',
    title: 'Gestión de Obras & Terreno',
    items: [
      {
        id: 'dashboard',
        label: 'Tablero General',
        shortLabel: 'Tablero',
        description: 'KPIs ejecutivos y semáforos municipales',
        icon: Activity,
        shortcut: '1',
        staticBadge: 'KPIs',
        badgeType: 'traffic_light',
      },
      {
        id: 'projects',
        label: 'Proyectos & EDT',
        shortLabel: 'Obras',
        description: 'Desglose WBS, Gantt, Curva S y SICOES',
        icon: Layers,
        shortcut: '2',
        badgeType: 'projects_count',
        subItems: [
          {
            id: 'projects:edt',
            label: 'Desglose EDT / WBS',
            subTab: 'edt',
            description: 'Componentes, actividades y pesos',
          },
          {
            id: 'projects:gantt',
            label: 'Cronograma Gantt',
            subTab: 'gantt',
            description: 'Programación mensual de ejecución',
          },
          {
            id: 'projects:scurve',
            label: 'Curva S Físico-Financiera',
            subTab: 'scurve',
            description: 'Brechas y alertas de sobrepago',
          },
          {
            id: 'projects:contract',
            label: 'Ficha SICOES y Pólizas',
            subTab: 'contract',
            description: 'CUCE, garantías y boletas vigentes',
          },
        ],
      },
      {
        id: 'map',
        label: 'GIS Satelital HD',
        shortLabel: 'GIS',
        description: 'Mapa satelital, Street View 360° y GPS',
        icon: MapPin,
        shortcut: '3',
        staticBadge: 'HD',
        badgeType: 'static',
      },
      {
        id: 'field',
        label: 'Fiscalización Móvil',
        shortLabel: 'Campo',
        description: 'Captura de avances GPS y aprobación',
        icon: Smartphone,
        shortcut: '4',
        staticBadge: 'GPS',
        badgeType: 'pending_reports',
        subItems: [
          {
            id: 'field:submit',
            label: 'Registrar Avance GPS',
            subTab: 'submit',
            description: 'Subir evidencia fotográfica en obra',
          },
          {
            id: 'field:review',
            label: 'Bandeja de Aprobación',
            subTab: 'review',
            description: 'Validación oficial del fiscalizador',
          },
        ],
      },
    ],
  },
  {
    id: 'planificacion',
    title: 'Planificación & Transparencia',
    items: [
      {
        id: 'strategic',
        label: 'Planificación POA',
        shortLabel: 'POA',
        description: 'Formas 1, 2 y 3, trazabilidad y fórmulas',
        icon: Compass,
        shortcut: '5',
        staticBadge: 'F 1,2,3',
        badgeType: 'static',
        subItems: [
          {
            id: 'strategic:forma1',
            label: 'Forma 1 · Articulación PEI',
            subTab: 'formas:forma1',
            description: 'Estructura programática PTDI / POA',
          },
          {
            id: 'strategic:forma2',
            label: 'Forma 2 · Matriz Indicadores',
            subTab: 'formas:forma2',
            description: 'Metas, líneas base y ponderación',
          },
          {
            id: 'strategic:forma3',
            label: 'Forma 3 · Prog. Trimestral',
            subTab: 'formas:forma3',
            description: 'Ejecución T1–T4 y presupuesto',
          },
          {
            id: 'strategic:tree',
            label: 'Árbol de Trazabilidad',
            subTab: 'tree',
            description: 'Área → Objetivo → Indicador → Obra',
          },
          {
            id: 'strategic:formulas',
            label: 'Fórmulas de Ponderación',
            subTab: 'formulas',
            description: 'Metodología de cálculo Ley 1178',
          },
        ],
      },
      {
        id: 'report',
        label: 'Informe Oficial',
        shortLabel: 'Informe',
        description: 'Rendición de cuentas imprimible y CSV',
        icon: FileText,
        shortcut: '6',
      },
      {
        id: 'citizen',
        label: 'Control Social',
        shortLabel: 'Ciudadano',
        description: 'Portal de transparencia Ley 341',
        icon: ShieldCheck,
        shortcut: '7',
        subItems: [
          {
            id: 'citizen:projects',
            label: 'Obras en Ejecución',
            subTab: 'projects',
            description: 'Avance público por distrito municipal',
          },
          {
            id: 'citizen:inquiries',
            label: 'Consultas y Denuncias',
            subTab: 'inquiries',
            description: 'Buzón vecinal de control social',
          },
        ],
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

export const TAB_LABELS: Record<NavTabId, string> = {
  dashboard: 'Tablero Ejecutivo de Control Municipal',
  projects: 'Programación de Obras y Desglose EDT / WBS',
  field: 'Fiscalización Móvil y Validación de Terreno',
  strategic: 'Planificación POA (Formas 1, 2 y 3)',
  map: 'Sistema de Información Geográfica (GIS Satelital HD)',
  report: 'Informe Oficial de Rendición de Cuentas',
  citizen: 'Portal Ciudadano y Control Social (Ley 341)',
};

export function getSubItemLabel(tab: NavTabId, subTab?: string | null): string | null {
  if (!subTab) return null;
  const item = ALL_NAV_ITEMS.find((nav) => nav.id === tab);
  const match = item?.subItems?.find((sub) => sub.subTab === subTab);
  return match?.label || null;
}

export function getRoleDefinition(roleKey: string): RoleDefinition {
  return ROLES.find((r) => r.key === roleKey) || ROLES[0];
}
