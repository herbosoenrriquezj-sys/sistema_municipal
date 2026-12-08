import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';
const SESSION_KEY = 'sigem_session';

export type Rol = 'admin' | 'alcalde' | 'secretario' | 'director' | 'tecnico';
export type Estado = 'critico' | 'riesgo' | 'ruta' | 'sin_programacion';

export interface Session {
  token: string;
  role: Rol;
  user_name: string;
  username: string;
  direccion: string | null;
  cargo: string | null;
  can_meeting_mode: boolean;
  must_change_password: boolean;
}

export interface Config { municipio: string; titulo: string; nombre_completo: string; gestion: number }

export interface LoginUser { username: string; label: string; role: Rol; grupo: string }
export interface Periodo { value: string; label: string }

export interface ProyectoFila {
  id: string;
  codigo_sigep: string;
  nombre: string;
  apertura_programatica: string | null;
  direccion: string | null;
  responsable_id: string;
  responsable_cargo: string | null;
  presupuesto_vigente: number;
  fin_programado: number;
  presupuesto_ejecutado: number;
  fin_indice: number | null;
  estado_fin: Estado;
  tareas_programadas_fecha: number;
  tareas_programadas_gestion: number;
  tareas_ejecutadas: number;
  fis_indice: number | null;
  estado_fis: Estado;
  estado: Estado;
}

export interface Grupo {
  clave: string; titulo: string; tipo: string; n: number; vigente: number;
  fin_indice: number | null; fin_estado: Estado;
  tareas_ejecutadas: number; tareas_programadas: number; fis_indice: number | null; fis_estado: Estado;
}

export interface PuntoCurva { periodo: string; label: string; programado: number; ejecutado: number | null }

export interface Dashboard {
  corte: string;
  corte_label: string;
  periodos: Periodo[];
  usuario: { id: string; nombre: string; rol: Rol; etiqueta: string; direccion: string | null; cargo: string | null; modo_reunion: boolean };
  filtro: { apertura: string | null; direccion: string | null; responsable: string | null };
  umbrales: { ruta: number; riesgo: number };
  resumen: {
    n_proyectos: number;
    vigente: number;
    fin: { programado: number; ejecutado: number; programado_pct_vigente: number | null; ejecutado_pct_vigente: number | null; indice: number | null; estado: Estado };
    fisico: { programadas_fecha: number; programadas_gestion: number; ejecutadas: number; programado_pct_gestion: number | null; ejecutado_pct_programado: number | null; indice: number | null; estado: Estado };
  };
  anterior: { corte: string; corte_label: string; fin_ejecutado_pct_vigente: number | null; fisico_ejecutadas: number } | null;
  alertas_resumen: { total: number; criticas: number };
  curva_fin: PuntoCurva[];
  curva_fisico: PuntoCurva[];
  grupos: { apertura: Grupo[]; direccion: Grupo[]; responsable: Grupo[] };
  proyectos: ProyectoFila[];
}

export interface Alerta extends ProyectoFila { motivos: { nivel: 'critico' | 'riesgo'; texto: string }[] }
export interface AlertasResp {
  corte: string; corte_label: string; usuario: string; umbrales: { ruta: number; riesgo: number };
  total: number; alertas: Alerta[];
}

export interface UsuarioAdmin {
  id: string; username: string | null; email: string; full_name: string; role: Rol;
  direccion: string | null; cargo: string | null; is_active: boolean; n_proyectos: number;
}
export interface AsignacionResp {
  responsables: { id: string; cargo: string; direccion: string | null; username: string | null }[];
  proyectos: { id: string; codigo_sigep: string; nombre: string; apertura_programatica: string | null; direccion: string | null; responsable_id: string; responsable_cargo: string | null; presupuesto_vigente: number }[];
}

// ----------------------------- sesión -----------------------------
export const getSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
};
const saveSession = (s: Session) => localStorage.setItem(SESSION_KEY, JSON.stringify(s));
export const clearSession = () => localStorage.removeItem(SESSION_KEY);

const http = axios.create({ baseURL: API_BASE, headers: { 'Content-Type': 'application/json' } });
http.interceptors.request.use((cfg) => {
  const s = getSession();
  if (s) cfg.headers.Authorization = `Bearer ${s.token}`;
  return cfg;
});
http.interceptors.response.use(
  (r) => r,
  (err) => {
    const url: string = err.config?.url || '';
    if (err.response?.status === 401 && !url.includes('/auth/login')) {
      clearSession();
      window.dispatchEvent(new Event('sigem:logout'));
    }
    return Promise.reject(err);
  },
);

export const errorMessage = (e: any, fallback = 'No se pudo completar la operación.'): string => {
  const d = e?.response?.data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d[0]?.msg) return d[0].msg;
  return fallback;
};

// ----------------------------- API -----------------------------
export const sigemApi = {
  loginUsers: () => http.get<LoginUser[]>('/auth/login-users').then((r) => r.data),
  login: async (username: string, password: string): Promise<Session> => {
    const { data } = await http.post('/auth/login-json', { username, password });
    const s: Session = {
      token: data.access_token, role: data.role, user_name: data.user_name, username: data.username,
      direccion: data.direccion, cargo: data.cargo, can_meeting_mode: data.can_meeting_mode,
      must_change_password: !!data.must_change_password,
    };
    saveSession(s);
    return s;
  },
  periodos: () => http.get<{ periodos: Periodo[] }>('/sigem/periodos').then((r) => r.data.periodos),
  dashboard: (corte: string | null, filtro: { apertura?: string; direccion?: string; responsable?: string }) =>
    http.get<Dashboard>('/sigem/dashboard', { params: { corte: corte || undefined, ...filtro } }).then((r) => r.data),
  alertas: (corte: string | null) =>
    http.get<AlertasResp>('/sigem/alertas', { params: { corte: corte || undefined } }).then((r) => r.data),
  usuarios: () => http.get<UsuarioAdmin[]>('/users').then((r) => r.data),
  crearUsuario: (data: Record<string, unknown>) => http.post<UsuarioAdmin>('/users', data).then((r) => r.data),
  actualizarUsuario: (id: string, data: Record<string, unknown>) => http.patch<UsuarioAdmin>(`/users/${id}`, data).then((r) => r.data),
  asignacion: () => http.get<AsignacionResp>('/sigem/asignacion').then((r) => r.data),
  config: () => http.get<Config>('/auth/config').then((r) => r.data),
  cambiarPassword: async (actual: string, nueva: string) => {
    await http.post('/auth/change-password', { current_password: actual, new_password: nueva });
    const s = getSession();
    if (s) saveSession({ ...s, must_change_password: false });
  },
  importar: (archivo: File) => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    return http.post<{ creados: number; actualizados: number; total: number }>('/sigem/importar', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  descargarPlantilla: async () => {
    const r = await http.get('/sigem/plantilla', { responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url; a.download = 'plantilla_sigem.xlsx'; a.click();
    URL.revokeObjectURL(url);
  },
  asignarResponsable: (projectId: string, userId: string) =>
    http.patch(`/sigem/proyectos/${projectId}/responsable`, { user_id: userId }).then((r) => r.data),
};

// ----------------------------- formato -----------------------------
const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fmtNum = (n: number | null | undefined) => (n == null ? '—' : nf0.format(Math.round(n)));
export const fmtBs = (n: number | null | undefined) => (n == null ? '—' : `Bs ${nf0.format(Math.round(n))}`);
export const fmtPct = (n: number | null | undefined) => (n == null ? '—' : `${nf1.format(n)} %`);

export const ESTADO_COLOR: Record<Estado, string> = {
  critico: '#D9261C',
  riesgo: '#E8860C',
  ruta: '#138A3E',
  sin_programacion: '#9A9893',
};
export const ESTADO_LABEL: Record<Estado, string> = {
  critico: 'Crítico',
  riesgo: 'En riesgo',
  ruta: 'En ruta',
  sin_programacion: 'Sin programación',
};
