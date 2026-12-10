import React, { useEffect, useState } from 'react';
import { Cargando } from './Carga';
import logo from '../../Images/sigem-logo.svg';
import { ESTADO_COLOR, ESTADO_LABEL, PortalResp, errorMessage, fmtBs, fmtNum, fmtPct, sigemApi } from '../../services/sigem';

const campo = 'mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal';
const tarjeta = 'bg-white rounded-xl border border-[#E1DED8] p-4';
const POR_PAGINA = 20;

const FormConsulta: React.FC<{ proyectos: NonNullable<PortalResp['proyectos']> }> = ({ proyectos }) => {
  const vacio = { nombre: '', contacto: '', comunidad: '', mensaje: '', proyecto_id: '', sitio_web: '' };
  const [f, setF] = useState(vacio);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const poner = (k: keyof typeof vacio) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setAviso(null);
    try {
      await sigemApi.enviarConsulta({ ...f, proyecto_id: f.proyecto_id || null });
      setF(vacio);
      setAviso({ ok: true, texto: 'Gracias. Su consulta fue enviada a la alcaldía.' });
    } catch (err) {
      setAviso({ ok: false, texto: errorMessage(err, 'No se pudo enviar. Revise los datos e intente de nuevo.') });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className={`${tarjeta} mt-2`}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Su nombre<input required minLength={3} maxLength={150} value={f.nombre} onChange={poner('nombre')} className={campo} /></label>
        <label className="text-sm font-semibold">Celular o correo<input required minLength={5} maxLength={100} value={f.contacto} onChange={poner('contacto')} className={campo} /></label>
        <label className="text-sm font-semibold">Comunidad o barrio<input required minLength={2} maxLength={50} value={f.comunidad} onChange={poner('comunidad')} className={campo} /></label>
        <label className="text-sm font-semibold">
          Sobre qué obra (opcional)
          <select value={f.proyecto_id} onChange={poner('proyecto_id')} className={campo}>
            <option value="">Consulta general</option>
            {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre.slice(0, 80)}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold sm:col-span-2">Su consulta o reclamo<textarea required minLength={10} maxLength={1000} rows={3} value={f.mensaje} onChange={poner('mensaje')} className={campo} /></label>
      </div>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.sitio_web} onChange={poner('sitio_web')} className="absolute -left-[9999px]" />
      <p className="mt-2 text-xs text-[#6B6964]">Su nombre y contacto solo los ve la alcaldía, para poder responderle.</p>
      <button type="submit" disabled={enviando} className="mt-2 rounded-md bg-[#B3261E] text-white px-4 py-2 text-sm font-bold disabled:opacity-50">
        {enviando ? 'Enviando…' : 'Enviar consulta'}
      </button>
      {aviso && <p role="status" className={`mt-2 text-sm font-semibold ${aviso.ok ? 'text-[#138A3E]' : 'text-[#B3261E]'}`}>{aviso.texto}</p>}
    </form>
  );
};

/** Página pública: cualquiera puede verla, sin contraseña. */
export const Portal: React.FC = () => {
  const [d, setD] = useState<PortalResp | null>(null);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [area, setArea] = useState('');
  const [cuantos, setCuantos] = useState(POR_PAGINA);

  useEffect(() => {
    sigemApi.portal()
      .then((r) => { setD(r); document.title = `Transparencia · ${r.municipio}`; })
      .catch((e) => setError(errorMessage(e, 'No se pudo cargar el portal.')));
  }, []);

  const q = busqueda.trim().toLowerCase();
  const filtrados = (d?.proyectos ?? []).filter((p) => (!area || p.area === area) && (!q || p.nombre.toLowerCase().includes(q)));

  return (
    <div className="min-h-screen bg-[#F5F3EF] text-[#111]">
      <header className="bg-[#111] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <img src={logo} alt="" aria-hidden="true" className="h-10 w-10" />
          <div className="leading-tight">
            <p className="font-extrabold text-lg">Portal de transparencia</p>
            <p className="text-sm text-white/70">{d?.municipio}</p>
          </div>
          <a href="/" className="ml-auto text-sm font-semibold text-white/80 hover:text-white whitespace-nowrap"><span className="hidden sm:inline">Ingreso de funcionarios</span><span className="sm:hidden">Ingresar</span></a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {error && <p role="alert" className="font-medium text-[#B3261E]">{error}</p>}
        {!d && !error && <Cargando />}
        {d && !d.resumen && <p className={tarjeta}>El portal de transparencia todavía no está publicado. Vuelva pronto.</p>}
        {d?.resumen && (
          <>
            {d.vista_previa && (
              <p className="mb-4 rounded-lg border-2 border-[#F5B82E] bg-[#FFF7E0] px-3 py-2 text-sm font-semibold text-[#111]">
                Vista previa: solo usted (administrador) puede ver esto. Los vecinos todavía no.
              </p>
            )}
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">¿En qué se gasta el presupuesto de su municipio?</h1>
            <p className="mt-1 text-[#6B6964]">Gestión {d.gestion} · datos al {d.corte}</p>

            <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                ['Presupuesto', fmtBs(d.resumen.vigente)],
                ['Gastado', fmtBs(d.resumen.ejecutado)],
                ['Del presupuesto usado', fmtPct(d.resumen.ejecutado_pct)],
                ['Proyectos y actividades', fmtNum(d.resumen.proyectos)],
              ].map(([t, v]) => (
                <div key={t} className={tarjeta}><p className="text-sm text-[#6B6964]">{t}</p><p className="text-base min-[420px]:text-xl sm:text-2xl font-extrabold whitespace-nowrap">{v}</p></div>
              ))}
            </div>

            <h2 className="mt-8 text-xl font-bold">Presupuesto por área</h2>
            <ul className={`${tarjeta} mt-2 space-y-2`}>
              {d.areas!.map((a) => (
                <li key={a.nombre}>
                  <button className="w-full text-left" onClick={() => { setArea(a.nombre); setCuantos(POR_PAGINA); document.getElementById('obras')?.scrollIntoView({ behavior: 'smooth' }); }}>
                    <span className="flex justify-between gap-3 text-sm"><span className="font-semibold">{a.nombre}</span><span className="whitespace-nowrap">{fmtBs(a.vigente)}</span></span>
                    <span className="block h-2 mt-1 rounded-full bg-[#ECE9E3]">
                      <span className="block h-full rounded-full bg-[#B3261E]" style={{ width: `${(a.vigente / Math.max(1, d.areas![0].vigente)) * 100}%` }} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <h2 id="obras" className="mt-8 text-xl font-bold">Proyectos y obras</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <input type="search" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setCuantos(POR_PAGINA); }} placeholder="Buscar: agua, escuela, camino…" aria-label="Buscar proyecto" className={`${campo} !w-auto flex-1 min-w-[14rem] !mt-0`} />
              <select value={area} onChange={(e) => { setArea(e.target.value); setCuantos(POR_PAGINA); }} aria-label="Área" className={`${campo} !w-auto !mt-0`}>
                <option value="">Todas las áreas</option>
                {d.areas!.map((a) => <option key={a.nombre}>{a.nombre}</option>)}
              </select>
            </div>
            <ul className="mt-3 space-y-2">
              {filtrados.slice(0, cuantos).map((p) => (
                <li key={p.id} className="bg-white rounded-lg border border-[#E1DED8] border-l-4 p-3" style={{ borderLeftColor: ESTADO_COLOR[p.estado] }}>
                  <p className="font-bold leading-snug">{p.nombre}</p>
                  <p className="text-sm text-[#6B6964]">{p.area}</p>
                  <p className="mt-1 text-sm">
                    Presupuesto {fmtBs(p.vigente)} · gastado {fmtBs(p.ejecutado)} ({fmtPct(p.ejecutado_pct)})
                    {p.avance_fisico != null && ` · trabajo realizado ${fmtPct(p.avance_fisico)}`}
                  </p>
                  <p className="text-sm font-semibold" style={{ color: ESTADO_COLOR[p.estado] }}>{ESTADO_LABEL[p.estado]}</p>
                </li>
              ))}
              {filtrados.length === 0 && <li className={tarjeta}>No se encontraron proyectos.</li>}
            </ul>
            {filtrados.length > cuantos && (
              <button onClick={() => setCuantos((c) => c + POR_PAGINA)} className="mt-3 rounded-md border border-[#CFCCC6] bg-white px-4 py-2 text-sm font-bold">
                Ver más ({filtrados.length - cuantos} restantes)
              </button>
            )}

            {d.objetivos!.length > 0 && (
              <>
                <h2 className="mt-8 text-xl font-bold">Lo que queremos lograr</h2>
                {d.objetivos!.map((o, n) => (
                  <section key={n} className={`${tarjeta} mt-2`}>
                    <h3 className="font-bold">{o.descripcion}</h3>
                    {o.indicadores.map((i, k) => (
                      <p key={k} className="mt-1 text-sm">
                        {i.nombre}: {i.actual == null ? 'sin dato todavía' : `${fmtNum(i.actual)} de ${fmtNum(i.meta)} ${i.unidad}`}
                        {i.avance != null && <strong style={{ color: ESTADO_COLOR[i.estado] }}> ({fmtPct(i.avance)})</strong>}
                      </p>
                    ))}
                  </section>
                ))}
              </>
            )}

            <h2 className="mt-8 text-xl font-bold">Envíe su consulta</h2>
            {d.activo ? <FormConsulta proyectos={d.proyectos!} /> : <p className={`${tarjeta} mt-2`}>El formulario se activa cuando publique el portal.</p>}
            {(d.contacto.direccion || d.contacto.telefono || d.contacto.correo) && (
              <p className="mt-4 text-sm">
                <strong>Atención al público:</strong> {[d.contacto.direccion, d.contacto.telefono, d.contacto.correo].filter(Boolean).join(' · ')}
              </p>
            )}
            <p className="mt-6 text-xs text-[#6B6964]">
              El presupuesto y lo gastado en el año vienen del POA. El reparto por mes y el trabajo realizado pueden ser estimaciones.
            </p>
          </>
        )}
      </main>
    </div>
  );
};
