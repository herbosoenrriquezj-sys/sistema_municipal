import React, { useEffect, useRef, useState } from 'react';
import logo from '../../Images/sigem-logo.svg';
import { Periodo, Session } from '../../services/sigem';

export type Vista = 'tablero' | 'asignacion' | 'alertas' | 'aprobaciones' | 'objetivos' | 'transparencia' | 'bitacora' | 'ajustes' | 'mapa';

interface Props {
  session: Session;
  etiqueta: string;
  vista: Vista;
  onVista: (v: Vista) => void;
  periodos: Periodo[];
  corte: string | null;
  onCorte: (c: string) => void;
  modoReunion: boolean;
  onModoReunion: () => void;
  onSalir: () => void;
  onCambiarPassword: () => void;
  titulo: string;
  gestion: number;
  alertasCriticas: number;
  porAprobar: number;
  oscuro: boolean;
  onOscuro: () => void;
}

const ROL_LABEL: Record<string, string> = {
  admin: 'Administrador', alcalde: 'Alcalde', secretario: 'Secretario', director: 'Director', tecnico: 'Operativo',
};

const iniciales = (n: string) =>
  n.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase();

export const SigemNavbar: React.FC<Props> = ({
  session, etiqueta, vista, onVista, periodos, corte, onCorte, modoReunion, onModoReunion, onSalir,
  onCambiarPassword, titulo, gestion, alertasCriticas, porAprobar, oscuro, onOscuro,
}) => {
  const [menu, setMenu] = useState(false);       // hamburguesa (celular)
  const [perfil, setPerfil] = useState(false);   // menú de usuario
  const perfilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!perfil) return;
    const fuera = (e: MouseEvent) => { if (!perfilRef.current?.contains(e.target as Node)) setPerfil(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPerfil(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [perfil]);

  const idx = periodos.findIndex((p) => p.value === (corte ?? periodos[periodos.length - 1]?.value));
  const ir = (d: number) => { const n = periodos[idx + d]; if (n) onCorte(n.value); };

  const tab = (id: Vista, label: string, badge?: number) => (
    <button
      key={id} onClick={() => { onVista(id); setMenu(false); }} aria-current={vista === id ? 'page' : undefined}
      className={`relative px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors border-b-[3px] ${
        vista === id ? 'text-white border-[#F5B82E]' : 'text-[#BDBBB6] border-transparent hover:text-white hover:border-white/30'
      }`}
    >
      {label}
      {!!badge && (
        <span className="ml-1.5 inline-flex min-w-[1.25rem] h-5 items-center justify-center rounded-full bg-[#D9261C] px-1.5 text-[0.7rem] font-bold text-white"
          aria-label={`${badge} ${id === 'alertas' ? 'alertas críticas' : 'pendientes por aprobar'}`}>{badge}</span>
      )}
    </button>
  );

  const selectorCorte = periodos.length > 0 && (
    <div className="flex items-center gap-1 text-sm text-[#E4E2DD]" role="group" aria-label="Corte">
      <span className="mr-1 hidden lg:inline">Corte</span>
      <button onClick={() => ir(-1)} disabled={idx <= 0} aria-label="Mes anterior"
        className="h-8 w-8 rounded-md border border-[#6B6964] hover:border-white disabled:opacity-30 disabled:hover:border-[#6B6964] text-lg leading-none">‹</button>
      <select
        value={corte ?? periodos[periodos.length - 1].value} onChange={(e) => onCorte(e.target.value)} aria-label="Elegir corte"
        className="rounded-md bg-[#F5F3EF] text-[#111] px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9261C]"
      >
        {periodos.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>
      <button onClick={() => ir(1)} disabled={idx < 0 || idx >= periodos.length - 1} aria-label="Mes siguiente"
        className="h-8 w-8 rounded-md border border-[#6B6964] hover:border-white disabled:opacity-30 disabled:hover:border-[#6B6964] text-lg leading-none">›</button>
    </div>
  );

  const botonReunion = session.can_meeting_mode && (
    <button onClick={onModoReunion} className="rounded-md bg-[#D9261C] hover:bg-[#B91F16] px-3 py-1.5 text-sm font-bold text-white whitespace-nowrap">
      {modoReunion ? 'Salir de modo reunión' : 'Modo reunión'}
    </button>
  );

  return (
    <header className="no-print bg-[#111111] text-white sticky top-0 z-40 shadow-md">
      <div className="px-4 sm:px-6 flex flex-wrap items-center gap-x-3 md:gap-x-5 min-h-[3.75rem]">
        {/* Izquierda: marca + navegación */}
        <div className="flex items-center whitespace-nowrap py-2.5">
          <img src={logo} alt="" aria-hidden="true" className="h-9 w-9 mr-2.5" />
          <div className="leading-tight">
            <span className="block font-extrabold text-xl tracking-tight">SIGEM</span>
            <span className="hidden xl:block text-[0.7rem] text-[#BDBBB6] -mt-0.5">{titulo} · Gestión {gestion}</span>
          </div>
        </div>

        {/* En pantallas que no son muy anchas las pestañas van en su propia fila, para que todo entre */}
        <nav className="hidden md:flex items-stretch order-last w-full overflow-x-auto border-t border-white/10 min-[1600px]:order-none min-[1600px]:w-auto min-[1600px]:self-stretch min-[1600px]:border-t-0 min-[1600px]:ml-5" aria-label="Principal">
          {tab('tablero', 'Tablero')}
          {['admin', 'secretario', 'director'].includes(session.role) && tab('asignacion', 'Asignación')}
          {['admin', 'director'].includes(session.role) && tab('aprobaciones', 'Aprobaciones', porAprobar)}
          {tab('alertas', 'Alertas', alertasCriticas)}
          {tab('objetivos', 'Objetivos')}
          {tab('mapa', 'Mapa')}
          {session.role === 'admin' && tab('transparencia', 'Transparencia')}
        </nav>

        {/* Centro: corte */}
        <div className="hidden md:flex flex-1 justify-center">{(vista === 'tablero' || vista === 'alertas') && selectorCorte}</div>

        {/* Derecha: acciones y perfil */}
        <div className="ml-auto md:ml-0 flex items-center gap-2">
          <span className="hidden md:inline-flex">{botonReunion}</span>
          <button onClick={onOscuro} aria-label={oscuro ? 'Activar modo claro' : 'Activar modo oscuro'} title={oscuro ? 'Modo claro' : 'Modo oscuro'}
            className="h-9 w-9 rounded-md border border-[#6B6964] hover:border-white flex items-center justify-center">
            {oscuro ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" /></svg>
            )}
          </button>

          <div className="relative" ref={perfilRef}>
            <button onClick={() => setPerfil((p) => !p)} aria-haspopup="menu" aria-expanded={perfil} aria-label="Menú de usuario"
              className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-white/10">
              <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[#F5B82E] to-[#E0861C] text-[#111] text-sm font-extrabold flex items-center justify-center">
                {iniciales(session.user_name)}
              </span>
              <span className="hidden lg:block text-left leading-tight max-w-[10rem]">
                <span className="block text-sm font-semibold truncate">{etiqueta}</span>
                <span className="block text-[0.7rem] text-[#BDBBB6]">{ROL_LABEL[session.role] ?? session.role}</span>
              </span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#BDBBB6]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {perfil && (
              <div role="menu" className="animate-popIn absolute right-0 mt-2 w-72 rounded-xl bg-white text-[#111] shadow-2xl border border-[#E1DED8] overflow-hidden">
                <div className="px-4 py-3 bg-[#F5F3EF] border-b border-[#E1DED8]">
                  <p className="font-extrabold leading-tight">{session.user_name}</p>
                  <p className="text-sm text-[#55534F]">{session.cargo ?? ROL_LABEL[session.role]}</p>
                  {session.direccion && <p className="text-sm text-[#6B6964]">{session.direccion}</p>}
                  <p className="mt-1 text-xs text-[#6B6964]">@{session.username} · {ROL_LABEL[session.role] ?? session.role}</p>
                </div>
                {session.role === 'admin' && ([['ajustes', 'Ajustes del municipio'], ['bitacora', 'Bitácora']] as const).map(([id, texto]) => (
                  <button key={id} role="menuitem" onClick={() => { setPerfil(false); setMenu(false); onVista(id); }}
                    className="w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F3EF] border-b border-[#EEECE7]">{texto}</button>
                ))}
                <button role="menuitem" onClick={() => { setPerfil(false); onCambiarPassword(); }}
                  className="w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F3EF]">Cambiar contraseña</button>
                <button role="menuitem" onClick={() => { setPerfil(false); onSalir(); }}
                  className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#B3261E] hover:bg-[#FBEDEC] border-t border-[#EEECE7]">Cerrar sesión</button>
              </div>
            )}
          </div>

          <button onClick={() => setMenu((m) => !m)} aria-label="Abrir menú" aria-expanded={menu}
            className="md:hidden h-9 w-9 rounded-md border border-[#6B6964] flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Panel móvil */}
      {menu && (
        <div className="md:hidden animate-fadeIn border-t border-white/10 px-4 pb-4 pt-2 flex flex-col gap-3">
          <nav className="flex flex-col" aria-label="Principal móvil">
            {tab('tablero', 'Tablero')}
            {['admin', 'secretario', 'director'].includes(session.role) && tab('asignacion', 'Asignación')}
            {['admin', 'director'].includes(session.role) && tab('aprobaciones', 'Aprobaciones', porAprobar)}
          {tab('alertas', 'Alertas', alertasCriticas)}
          {tab('objetivos', 'Objetivos')}
          {tab('mapa', 'Mapa')}
          {session.role === 'admin' && tab('transparencia', 'Transparencia')}
          </nav>
          {(vista === 'tablero' || vista === 'alertas') && <div className="flex justify-center">{selectorCorte}</div>}
          {botonReunion}
        </div>
      )}
    </header>
  );
};
