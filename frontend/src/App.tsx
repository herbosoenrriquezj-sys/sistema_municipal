import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoginView } from './components/sigem/LoginView';
import { SigemNavbar, Vista } from './components/sigem/SigemNavbar';
import { Dimension, FiltroTarjeta, Tablero } from './components/sigem/Tablero';
import { AlertasView } from './components/sigem/AlertasView';
import { CambioPassword } from './components/sigem/CambioPassword';
import { AsignacionView } from './components/sigem/AsignacionView';
import {
  AlertasResp, Config, Dashboard, Periodo, Session, clearSession, errorMessage, getSession, sigemApi,
} from './services/sigem';

export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(getSession());
  const [vista, setVista] = useState<Vista>('tablero');
  const [corte, setCorte] = useState<string | null>(null);
  const [dim, setDim] = useState<Dimension>('apertura');
  const [filtro, setFiltro] = useState<FiltroTarjeta | null>(null);
  const [modoReunion, setModoReunion] = useState(false);
  const [data, setData] = useState<Dashboard | null>(null);
  const [alertas, setAlertas] = useState<AlertasResp | null>(null);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);
  const [criticas, setCriticas] = useState(0);
  const [cambiandoPw, setCambiandoPw] = useState(false);
  const [oscuro, setOscuro] = useState(() => localStorage.getItem('sigem_oscuro') === '1');
  const alternarOscuro = () => setOscuro((o) => { localStorage.setItem('sigem_oscuro', o ? '0' : '1'); return !o; });
  const [config, setConfig] = useState<Config>({ municipio: '', titulo: 'GAM', nombre_completo: '', gestion: new Date().getFullYear() });

  useEffect(() => {
    sigemApi.config().then((c) => { setConfig(c); document.title = `SIGEM · ${c.titulo} · Gestión ${c.gestion}`; }).catch(() => undefined);
  }, []);

  const salir = useCallback(() => {
    clearSession();
    setCriticas(0);
    setCambiandoPw(false);
    setSession(null);
    setData(null);
    setAlertas(null);
    setFiltro(null);
    setCorte(null);
    setVista('tablero');
    setModoReunion(false);
  }, []);

  useEffect(() => {
    window.addEventListener('sigem:logout', salir);
    return () => window.removeEventListener('sigem:logout', salir);
  }, [salir]);

  // Carga de datos según vista, corte y filtro de tarjeta
  useEffect(() => {
    if (!session || vista === 'asignacion') return;
    const id = ++reqId.current;
    setLoading(true);
    const filtroApi = filtro ? { [filtro.dim]: filtro.clave } : {};
    const tarea = vista === 'tablero'
      ? sigemApi.dashboard(corte, filtroApi).then((d) => { if (id === reqId.current) { setData(d); setPeriodos(d.periodos); setCriticas(d.alertas_resumen.criticas); } })
      : sigemApi.alertas(corte).then((a) => { if (id === reqId.current) setAlertas(a); });
    tarea
      .then(() => { if (id === reqId.current) setError(''); })
      .catch((e) => { if (id === reqId.current) setError(errorMessage(e, 'No se pudo cargar el tablero.')); })
      .finally(() => { if (id === reqId.current) setLoading(false); });
  }, [session, vista, corte, filtro]);

  // Periodos disponibles aunque se inicie en Alertas o Asignación
  useEffect(() => {
    if (session && periodos.length === 0) {
      sigemApi.periodos().then(setPeriodos).catch(() => undefined);
    }
  }, [session, periodos.length]);

  // Modo reunión: pantalla completa + textos más grandes + solo anillos, curvas y tarjetas
  const toggleReunion = async () => {
    const activar = !modoReunion;
    setModoReunion(activar);
    setVista('tablero');
    try {
      if (activar && !document.fullscreenElement) await document.documentElement.requestFullscreen();
      if (!activar && document.fullscreenElement) await document.exitFullscreen();
    } catch { /* el navegador puede negar pantalla completa; el modo reunión sigue activo */ }
  };
  useEffect(() => {
    document.documentElement.classList.toggle('sigem-reunion', modoReunion);
    return () => document.documentElement.classList.remove('sigem-reunion');
  }, [modoReunion]);
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setModoReunion(false); };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (!session) {
    return <LoginView titulo={config.titulo} gestion={config.gestion} onLogin={(s) => { setSession(s); setVista('tablero'); }} />;
  }

  const etiqueta = data?.usuario.etiqueta ?? session.user_name;

  return (
    <div className={`min-h-screen bg-[#F5F3EF] text-[#111] ${oscuro ? 'sigem-dark' : ''}`}>
      <SigemNavbar
        session={session} etiqueta={etiqueta} vista={vista}
        onVista={(v) => { setVista(v); if (v !== 'tablero') setModoReunion(false); }}
        periodos={periodos} corte={corte ?? data?.corte ?? null}
        onCorte={setCorte} modoReunion={modoReunion} onModoReunion={toggleReunion} onSalir={salir}
        titulo={config.titulo} gestion={config.gestion}
        alertasCriticas={criticas} oscuro={oscuro} onOscuro={alternarOscuro} onCambiarPassword={() => setCambiandoPw(true)}
      />
      {cambiandoPw && !session.must_change_password && (
        <CambioPassword nombre={session.user_name} forzado={false} onSalir={() => setCambiandoPw(false)} onDone={() => setCambiandoPw(false)} />
      )}
      {session.must_change_password && (
        <CambioPassword nombre={session.user_name} onSalir={salir} onDone={() => setSession({ ...session, must_change_password: false })} />
      )}
      <main aria-busy={loading}>
        {error && <p role="alert" className="max-w-[94rem] mx-auto px-4 sm:px-6 pt-5 text-[#B3261E] font-medium">{error}</p>}
        {vista === 'tablero' && data && (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            <Tablero data={data} dim={dim} onDim={setDim} filtro={filtro} onFiltro={setFiltro} modoReunion={modoReunion} />
          </div>
        )}
        {vista === 'alertas' && alertas && <AlertasView data={alertas} />}
        {vista === 'asignacion' && session.role === 'admin' && <AsignacionView />}
        {loading && !data && !alertas && vista !== 'asignacion' && <p className="p-8 text-[#6B6964]">Cargando…</p>}
      </main>
    </div>
  );
};

export default App;
