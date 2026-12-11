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
export interface TareaPoa {
  codigo: string; nombre: string; grupo_codigo: string; grupo_nombre: string;
  mes_inicio: number; mes_fin: number; ponderacion: number; programado: number[]; ejecutado: number[];
}
export interface DetalleProyecto {
  proyecto: ProyectoFila; corte: string; corte_label: string; mes_corte: number;
  motivos: Alerta['motivos'];
  forma5: { mes: string; programado: number; ejecutado: number | null; prog_acumulado: number; ejec_acumulado: number | null }[];
  tareas: TareaPoa[];
  puede_registrar: boolean;
  puede_aprobar: boolean;
  revisiones: Revision[];
  reprogramaciones: Reprogramacion[];
  respaldos: Respaldo[];
}
export interface Revision {
  id: string; project_id: string; proyecto: string; tarea_codigo: string; tarea: string; mes: number;
  porcentaje: number; porcentaje_anterior: number; estado: 'pendiente' | 'aprobado' | 'rechazado';
  observacion: string | null; registrado_por: string; creado: string; revisado_por: string | null; archivos: number;
}
export const CAUSAS_ATRASO = ['Clima', 'Presupuesto o desembolsos', 'Contratación o adquisiciones', 'Conflicto social o comunidad', 'Problema técnico', 'Otra'];
export interface Reprogramacion {
  id: string; project_id: string; proyecto: string; tarea_codigo: string; tarea: string;
  causa: string; justificacion: string; medida: string; atraso: number; desde: number; hasta: number; mes_fin_anterior: number;
  estado: 'pendiente' | 'aprobado' | 'rechazado'; observacion: string | null; solicitado_por: string; creado: string; revisado_por: string | null;
}
export interface Programacion {
  linea_base: { aprobado_por: string; creado: string; tareas: Record<string, number[]> } | null;
  puede_programar: boolean; puede_aprobar: boolean; puede_reabrir: boolean;
}
export interface ActividadEdit {
  codigo: string | null; nombre: string;
  tareas: { codigo: string | null; nombre: string; mes_inicio: number; mes_fin: number; ponderacion: number }[];
}
export interface IndicadorDatos {
  nombre: string; unidad: string; linea_base: number; meta: number; tipo: 'manual' | 'proyectos';
  actual: number | null; fuente: string; proyecto_ids: string[];
}
export interface Indicador {
  id: string; codigo: string; nombre: string; unidad: string; linea_base: number; meta: number; tipo: 'manual' | 'proyectos';
  actual: number | null; avance: number | null; estado: Estado; fuente: string | null; proyectos: { id: string; nombre: string }[];
}
export interface Objetivo { id: string; codigo: string; descripcion: string; area_id: string; area: string; indicadores: Indicador[] }
export interface ObjetivosResp {
  puede_editar: boolean; areas: { id: string; nombre: string }[];
  proyectos: { id: string; nombre: string; area_id: string; indicador_id: string | null }[]; objetivos: Objetivo[];
}
export interface RegistroBitacora { id: string; usuario: string; rol: string; accion: string; detalle: string; creado: string }
export interface AjustesMunicipio {
  nombre: string; institucion: string; direccion: string; telefono: string; correo: string;
  firma_elaborado: string; firma_aprobado: string; avisos: boolean;
}
export interface AjustesResp {
  datos: AjustesMunicipio; correo_configurado: boolean;
  usuarios: { id: string; nombre: string; usuario: string | null; rol: Rol; correo: string }[];
}
export interface MapaResp {
  limite: [number, number][][];
  comunidades: { nombre: string; lat: number; lng: number; proyectos: { id: string; nombre: string; estado: Estado; vigente: number }[] }[];
  fotos: { id: string; project_id: string; proyecto: string; lat: number; lng: number; subido_por: string }[];
  total_proyectos: number; ubicados: number;
  obras: { id: string; nombre: string; elegida: string; donde: string[] }[];
}
export interface PortalResp {
  activo: boolean; vista_previa: boolean; municipio: string; gestion: number; corte?: string;
  contacto: { direccion: string; telefono: string; correo: string };
  resumen?: { proyectos: number; vigente: number; ejecutado: number; ejecutado_pct: number | null; avance_fisico: number | null };
  areas?: { nombre: string; proyectos: number; vigente: number }[];
  proyectos?: { id: string; nombre: string; area: string; vigente: number; ejecutado: number; ejecutado_pct: number | null; avance_fisico: number | null; estado: Estado }[];
  objetivos?: { descripcion: string; indicadores: { nombre: string; unidad: string; meta: number; actual: number | null; avance: number | null; estado: Estado }[] }[];
}
export interface Consulta { id: string; nombre: string; contacto: string; comunidad: string; mensaje: string; proyecto: string | null; respuesta: string | null; creado: string }
export interface ConsultasResp { portal_activo: boolean; consultas: Consulta[] }
export interface Respaldo {
  id: string; tarea_codigo: string; mes: number; nombre: string; tipo: string;
  latitud: number | null; longitud: number | null; subido_por: string; creado: string;
}
export const estadoDe = (idx: number | null): Estado =>
  idx == null ? 'sin_programacion' : idx < 70 ? 'critico' : idx < 85 ? 'riesgo' : 'ruta';

export interface AsignacionResp {
  puede_asignar_direccion: boolean;
  direcciones: string[];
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
// Avisa a la barra de carga cuántas respuestas se están esperando
let pendientes = 0;
const oyentes = new Set<(activo: boolean) => void>();
const contar = (n: number) => { pendientes += n; oyentes.forEach((f) => f(pendientes > 0)); };
export const onActividad = (f: (activo: boolean) => void) => {
  oyentes.add(f);
  f(pendientes > 0);
  return () => { oyentes.delete(f); };
};
http.interceptors.response.use(
  (r) => { contar(-1); return r; },
  (err) => { contar(-1); return Promise.reject(err); },
);

http.interceptors.request.use((cfg) => {
  contar(1);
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
  informe: async (formato: 'pdf' | 'xlsx' | 'pptx', corte: string, filtro: Record<string, string>) => {
    const r = await http.get<Blob>(`/sigem/reportes/${formato}`, { params: { corte, ...filtro }, responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url; a.download = `SIGEM_informe_${corte}.${formato}`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
  objetivos: () => http.get<ObjetivosResp>('/sigem/objetivos').then((r) => r.data),
  guardarObjetivo: (id: string | null, area_id: string, descripcion: string) =>
    id ? http.put(`/sigem/objetivos/${id}`, { area_id, descripcion }) : http.post('/sigem/objetivos', { area_id, descripcion }),
  eliminarObjetivo: (id: string) => http.delete(`/sigem/objetivos/${id}`),
  guardarIndicador: (objetivoId: string, id: string | null, datos: IndicadorDatos) =>
    id ? http.put(`/sigem/indicadores/${id}`, datos) : http.post(`/sigem/objetivos/${objetivoId}/indicadores`, datos),
  eliminarIndicador: (id: string) => http.delete(`/sigem/indicadores/${id}`),
  portal: () => http.get<PortalResp>('/transparency/portal').then((r) => r.data),
  publicarPortal: (activo: boolean) => http.put('/transparency/estado', { activo }),
  enviarConsulta: (datos: { nombre: string; contacto: string; comunidad: string; mensaje: string; proyecto_id: string | null; sitio_web: string }) =>
    http.post('/transparency/consultas', datos),
  consultas: () => http.get<ConsultasResp>('/transparency/consultas').then((r) => r.data),
  responderConsulta: (id: string, respuesta: string) => http.post(`/transparency/consultas/${id}/respuesta`, { respuesta }),
  bitacora: (buscar: string, saltar: number) =>
    http.get<{ total: number; registros: RegistroBitacora[] }>('/sigem/bitacora', { params: { buscar: buscar || undefined, saltar } }).then((r) => r.data),
  ajustes: () => http.get<AjustesResp>('/sigem/ajustes').then((r) => r.data),
  guardarAjustes: (datos: AjustesMunicipio) => http.put('/sigem/ajustes', datos),
  guardarCorreo: (userId: string, correo: string) => http.put(`/sigem/ajustes/correos/${userId}`, { correo }),
  probarCorreo: (correo: string) => http.post('/sigem/ajustes/correo-prueba', { correo }),
  mapa: () => http.get<MapaResp>('/sigem/mapa').then((r) => r.data),
  ubicarObra: (id: string, comunidad: string) => http.put(`/sigem/mapa/proyectos/${id}`, { comunidad }),
  descargarPlantilla: async () => {
    const r = await http.get('/sigem/plantilla', { responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url; a.download = 'plantilla_sigem.xlsx'; a.click();
    URL.revokeObjectURL(url);
  },
  proyecto: (id: string, corte: string | null) =>
    http.get<DetalleProyecto>(`/sigem/proyectos/${id}`, { params: corte ? { corte } : {} }).then((r) => r.data),
  registrarAvance: (projectId: string, codigo: string, mes: number, porcentaje: number) =>
    http.post<{ estado: 'pendiente' | 'aprobado' }>(`/sigem/proyectos/${projectId}/avance`, { codigo, mes, porcentaje }).then((r) => r.data),
  revisiones: () => http.get<Revision[]>('/sigem/revisiones').then((r) => r.data),
  programacion: (projectId: string) => http.get<Programacion>(`/sigem/proyectos/${projectId}/programacion`).then((r) => r.data),
  guardarProgramacion: (projectId: string, actividades: ActividadEdit[]) =>
    http.put(`/sigem/proyectos/${projectId}/programacion`, { actividades }).then((r) => r.data),
  aprobarLineaBase: (projectId: string) => http.post(`/sigem/proyectos/${projectId}/linea-base`).then((r) => r.data),
  reabrirProgramacion: (projectId: string) => http.delete(`/sigem/proyectos/${projectId}/linea-base`),
  reprogramaciones: () => http.get<Reprogramacion[]>('/sigem/reprogramaciones').then((r) => r.data),
  pedirReprogramacion: (projectId: string, data: { codigo: string; causa: string; justificacion: string; medida: string; desde: number; hasta: number }) =>
    http.post(`/sigem/proyectos/${projectId}/reprogramaciones`, data).then((r) => r.data),
  revisarReprogramacion: (id: string, aprobar: boolean, observacion: string) =>
    http.post(`/sigem/reprogramaciones/${id}`, { aprobar, observacion }).then((r) => r.data),
  revisar: (id: string, aprobar: boolean, observacion: string) =>
    http.post(`/sigem/revisiones/${id}`, { aprobar, observacion }).then((r) => r.data),
  subirRespaldo: (projectId: string, codigo: string, mes: number, archivo: File, ubicacion: { latitud: number; longitud: number } | null) => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('codigo', codigo);
    fd.append('mes', String(mes));
    if (ubicacion) { fd.append('latitud', String(ubicacion.latitud)); fd.append('longitud', String(ubicacion.longitud)); }
    return http.post(`/sigem/proyectos/${projectId}/respaldos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  respaldo: (id: string) => http.get<Blob>(`/sigem/respaldos/${id}`, { responseType: 'blob' }).then((r) => r.data),
  eliminarRespaldo: (id: string) => http.delete(`/sigem/respaldos/${id}`),
  asignarDireccion: (projectId: string, direccion: string) =>
    http.patch(`/sigem/proyectos/${projectId}/direccion`, { direccion }).then((r) => r.data),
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
