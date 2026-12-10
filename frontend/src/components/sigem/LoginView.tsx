import React, { useEffect, useMemo, useRef, useState } from 'react';
import logo from '../../Images/sigem-logo.svg';
import { LoginUser, Session, sigemApi, errorMessage } from '../../services/sigem';
import { LoginBackground } from './LoginBackground';

const GRUPOS = ['Autoridades', 'Directores', 'Operativos'];
const GRUPO_COLOR: Record<string, string> = {
  Autoridades: 'from-[#f5b82e] to-[#e0861c]',
  Directores: 'from-[#e0382a] to-[#9c1a12]',
  Operativos: 'from-[#4b5563] to-[#1f2937]',
};
const NIVELES = [
  { t: 'Operativo', d: 'Su información' },
  { t: 'Director', d: 'Su dirección' },
  { t: 'Secretario', d: 'Todas las direcciones' },
  { t: 'Alcalde', d: 'Todo, hasta el detalle' },
];

const iniciales = (label: string) =>
  label.replace(/[()]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase();

const Avatar: React.FC<{ u: LoginUser; size?: string }> = ({ u, size = 'h-11 w-11 text-sm' }) => (
  <span className={`${size} shrink-0 rounded-full bg-gradient-to-br ${GRUPO_COLOR[u.grupo] ?? GRUPO_COLOR.Operativos} text-white font-extrabold flex items-center justify-center shadow-md`}>
    {iniciales(u.label)}
  </span>
);

export const LoginView: React.FC<{ onLogin: (s: Session) => void; titulo: string; gestion: number }> = ({ onLogin, titulo, gestion }) => {
  const [users, setUsers] = useState<LoginUser[]>([]);
  const [grupo, setGrupo] = useState(GRUPOS[0]);
  const [selected, setSelected] = useState<LoginUser | null>(null);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [loading, setLoading] = useState(false);
  const [welcome, setWelcome] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const pwRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    sigemApi.loginUsers().then(setUsers).catch(() => setLoadError(true));
  }, []);

  const grupos = useMemo(() => GRUPOS.filter((g) => users.some((u) => u.grupo === g)), [users]);
  const visibles = users.filter((u) => u.grupo === grupo);

  useEffect(() => {
    if (grupos.length && !grupos.includes(grupo)) setGrupo(grupos[0]);
  }, [grupos, grupo]);

  useEffect(() => {
    if (selected) pwRef.current?.focus();
  }, [selected]);

  const elegir = (u: LoginUser) => { setSelected(u); setPassword(''); setError(''); setShow(false); };
  const volver = () => { setSelected(null); setPassword(''); setError(''); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError('');
    setLoading(true);
    try {
      const session = await sigemApi.login(selected.username, password);
      setWelcome(selected.label);
      window.setTimeout(() => onLogin(session), 1100);
    } catch (err) {
      setError(errorMessage(err, 'No se pudo conectar con el servidor.'));
      setShake((n) => n + 1);
      setPassword('');
      pwRef.current?.focus();
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#111] text-white flex flex-col">
      <LoginBackground />

      <header className="relative z-10 px-5 sm:px-8 py-4 flex items-center">
        <img src={logo} alt="SIGEM" className="h-9 w-9 mr-3 drop-shadow-lg" />
        <span className="font-extrabold text-xl tracking-tight">SIGEM</span>
        <span className="hidden sm:inline ml-2 text-sm text-white/70">{titulo} · Gestión {gestion}</span>
      </header>

      <div className="relative z-10 flex-1 grid lg:grid-cols-[1.1fr_1fr] gap-6 items-center px-5 sm:px-8 pb-8 max-w-7xl w-full mx-auto">
        {/* Panel de presentación */}
        <section className="hidden lg:block login-rise pr-6">
          <img src={logo} alt="" aria-hidden="true" className="h-24 w-24 mb-6 drop-shadow-2xl login-pulse rounded-2xl" />
          <h2 className="text-5xl font-extrabold leading-[1.05] tracking-tight">
            Sistema Integrado de<br /><span className="text-[#f5b82e]">Gestión Municipal</span>
          </h2>
          <p className="mt-4 text-lg text-white/80 max-w-xl leading-snug">
            Seguimiento financiero y físico del POA en un solo tablero, con la información justa para cada nivel de decisión.
          </p>
          <ol className="mt-8 flex items-stretch gap-2 max-w-2xl">
            {NIVELES.map((n, i) => (
              <li key={n.t} className="flex-1 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 px-3 py-3 hover:bg-white/20 hover:-translate-y-1 transition"
                  style={{ animation: `loginRise .6s ${0.15 + i * 0.1}s cubic-bezier(.16,1,.3,1) both` }}>
                <span className="block text-[0.7rem] font-bold text-[#f5b82e] mb-0.5">NIVEL {i + 1}</span>
                <span className="block font-bold leading-tight">{n.t}</span>
                <span className="block text-xs text-white/70 leading-tight mt-0.5">{n.d}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Tarjeta de acceso */}
        <section key={shake} className={`login-rise w-full max-w-md mx-auto lg:ml-auto ${shake ? 'login-shake' : ''}`}>
          <div className="relative rounded-2xl bg-white/95 backdrop-blur-xl text-[#111] shadow-2xl shadow-black/40 border border-white/40 p-5 sm:p-7 overflow-hidden">
            {welcome ? (
              <div className="py-10 text-center login-slide" role="status">
                <span className="mx-auto h-16 w-16 rounded-full bg-[#138A3E] text-white flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </span>
                <h2 className="mt-4 text-2xl font-extrabold">¡Bienvenido!</h2>
                <p className="mt-1 text-[#55534F]">{welcome}</p>
                <p className="mt-4 text-sm text-[#6B6964]">Preparando su tablero…</p>
              </div>
            ) : !selected ? (
              <div className="login-slide">
                <h1 className="text-2xl font-extrabold">Ingreso al SIGEM</h1>
                <p className="mt-1 text-sm text-[#55534F] leading-snug">Toque su perfil para continuar. Cada usuario ve solo lo que le corresponde por jerarquía.</p>

                <div role="tablist" className="mt-4 grid grid-flow-col auto-cols-fr gap-1 rounded-lg bg-[#EFEDE8] p-1">
                  {grupos.map((g) => (
                    <button key={g} role="tab" aria-selected={g === grupo} onClick={() => setGrupo(g)} type="button"
                      className={`rounded-md py-1.5 text-sm font-bold transition ${g === grupo ? 'bg-white shadow text-[#B3261E]' : 'text-[#55534F] hover:text-[#111]'}`}>
                      {g}
                    </button>
                  ))}
                </div>

                <ul className="mt-3 space-y-2 max-h-[22rem] overflow-y-auto overflow-x-hidden pr-1">
                  {visibles.map((u, i) => (
                    <li key={u.username} className="login-slide" style={{ animationDelay: `${i * 35}ms` }}>
                      <button type="button" onClick={() => elegir(u)}
                        className="group w-full flex items-center gap-3 rounded-xl border border-[#DAD7D1] bg-white px-3 py-2.5 text-left hover:border-[#B3261E] hover:shadow-md hover:-translate-y-0.5 transition focus:outline-none focus:ring-2 focus:ring-[#B3261E]/40">
                        <Avatar u={u} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold leading-tight truncate">{u.label}</span>
                          <span className="block text-xs text-[#6B6964]">@{u.username}</span>
                        </span>
                        <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#B3261E] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
                      </button>
                    </li>
                  ))}
                  {!users.length && !loadError && <li className="text-sm text-[#6B6964] py-6 text-center">Cargando usuarios…</li>}
                </ul>
                {loadError && (
                  <p role="alert" className="mt-3 text-sm font-medium text-[#B3261E]">
                    No se pudo cargar la lista de usuarios. Verifique la conexión con el servidor.
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={submit} className="login-slide">
                <button type="button" onClick={volver} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-[#55534F] hover:text-[#B3261E]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
                  Cambiar de usuario
                </button>
                <div className="flex items-center gap-3 rounded-xl bg-[#F5F3EF] p-3">
                  <Avatar u={selected} size="h-14 w-14 text-lg" />
                  <div className="min-w-0">
                    <p className="font-extrabold text-lg leading-tight truncate">{selected.label}</p>
                    <p className="text-sm text-[#6B6964]">@{selected.username} · {selected.grupo.replace(/es$/, '').replace(/s$/, '')}</p>
                  </div>
                </div>

                <label htmlFor="password" className="block mt-5 mb-1 text-sm font-semibold text-[#55534F]">Contraseña</label>
                <div className="relative">
                  <input
                    ref={pwRef} id="password" type={show ? 'text' : 'password'} value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock') ?? false)}
                    autoComplete="current-password" required placeholder="Ingrese su contraseña"
                    className="w-full rounded-lg border border-[#CFCCC6] bg-white pl-3 pr-11 py-3 text-[#111] focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30"
                  />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute inset-y-0 right-0 px-3 text-[#6B6964] hover:text-[#111]">
                    {show ? (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2.1-2.6 3.3M6.6 6.7C4.3 8.1 2.9 10.3 2.5 12c1 1.8 4.5 6 9.5 6 1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 004.2 4.2" /></svg>
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 12C3.5 10.2 7 6 12 6s8.5 4.2 9.5 6c-1 1.8-4.5 6-9.5 6s-8.5-4.2-9.5-6z" /><circle cx="12" cy="12" r="3" /></svg>
                    )}
                  </button>
                </div>
                {caps && <p className="mt-1.5 text-xs font-semibold text-[#E8860C]">⚠ Bloq Mayús está activado</p>}

                {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#B3261E]">{error}</p>}

                <button type="submit" disabled={loading || !password}
                  className="mt-5 w-full rounded-lg bg-gradient-to-r from-[#B3261E] to-[#d9261c] hover:brightness-110 active:scale-[.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold py-3 shadow-lg shadow-[#B3261E]/30 transition flex items-center justify-center gap-2">
                  {loading && <span className="login-spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" />}
                  {loading ? 'Verificando…' : 'Ingresar'}
                </button>
                <p className="mt-4 text-xs text-[#6B6964] leading-snug">
                  Cada contraseña es personal y la asigna el administrador. Si la olvidó, solicite una nueva a Planificación.
                </p>
              </form>
            )}
          </div>
        </section>
      </div>

      <footer className="relative z-10 pb-4 text-center text-xs text-white/50">
        <a href="/transparencia" className="block mb-1 text-sm font-semibold text-white/80 hover:text-white underline">¿Es vecino? Vea el portal de transparencia</a>
        {titulo} · Gestión {gestion}
      </footer>
    </div>
  );
};
