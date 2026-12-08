import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoginView } from './components/sigem/LoginView';
import { SigemNavbar, Vista } from './components/sigem/SigemNavbar';
import { Dimension, FiltroTarjeta, Tablero } from './components/sigem/Tablero';
import { AlertasView } from './components/sigem/AlertasView';
import { AsignacionView } from './components/sigem/AsignacionView';
import {
  AlertasResp, Dashboard, Periodo, Session, clearSession, errorMessage, getSession, sigemApi,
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

  const salir = useCallback(() => {
    clearSession();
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
      ? sigemApi.dashboard(corte, filtroApi).then((d) => { if (id === reqId.current) { setData(d); setPeriodos(d.periodos); } })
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
    document.documentElement.style.fontSize = modoReunion ? '125%' : '';
    return () => { document.documentElement.style.fontSize = ''; };
  }, [modoReunion]);
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setModoReunion(false); };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (!session) {
    return <LoginView onLogin={(s) => { setSession(s); setVista('tablero'); }} />;
  }

  const etiqueta = data?.usuario.etiqueta ?? session.user_name;

  return (
    <div className="min-h-screen bg-[#F5F3EF] text-[#111]">
      <SigemNavbar
        session={session} etiqueta={etiqueta} vista={vista}
        onVista={(v) => { setVista(v); if (v !== 'tablero') setModoReunion(false); }}
        periodos={periodos} corte={corte ?? data?.corte ?? null}
        onCorte={setCorte} modoReunion={modoReunion} onModoReunion={toggleReunion} onSalir={salir}
      />
      <main aria-busy={loading}>
        {error && <p role="alert" className="max-w-[1500px] mx-auto px-4 sm:px-6 pt-5 text-[#B3261E] font-medium">{error}</p>}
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
