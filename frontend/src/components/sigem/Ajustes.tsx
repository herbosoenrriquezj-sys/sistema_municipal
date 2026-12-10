import React, { useEffect, useState } from 'react';
import { Cargando } from './Carga';
import { AjustesMunicipio, AjustesResp, errorMessage, sigemApi } from '../../services/sigem';

const campo = 'mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal';
const tarjeta = 'mt-2 bg-white rounded-xl border border-[#E1DED8] p-4';
const boton = 'rounded-md px-3.5 py-2 text-sm font-bold disabled:opacity-50';

type Aviso = { ok: boolean; texto: string } | null;
const Mensaje: React.FC<{ a: Aviso }> = ({ a }) =>
  a && <p role="status" className={`mt-2 text-sm font-semibold ${a.ok ? 'text-[#138A3E]' : 'text-[#B3261E]'}`}>{a.texto}</p>;

const FormDatos: React.FC<{ inicial: AjustesMunicipio; onGuardado: () => void }> = ({ inicial, onGuardado }) => {
  const [f, setF] = useState(inicial);
  const [aviso, setAviso] = useState<Aviso>(null);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await sigemApi.guardarAjustes(f); setAviso({ ok: true, texto: 'Guardado.' }); onGuardado(); }
    catch (err) { setAviso({ ok: false, texto: errorMessage(err) }); }
  };
  const texto = (k: Exclude<keyof AjustesMunicipio, 'avisos'>, etiqueta: string, max: number, requerido = false) => (
    <label className="text-sm font-semibold">
      {etiqueta}
      <input required={requerido} maxLength={max} value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setAviso(null); }} className={campo} />
    </label>
  );
  return (
    <form onSubmit={guardar} className={tarjeta}>
      <div className="grid gap-3 sm:grid-cols-2">
        {texto('nombre', 'Nombre del municipio', 60, true)}
        {texto('institucion', 'Nombre completo de la institución', 150, true)}
      </div>
      <p className="mt-4 text-sm text-[#6B6964]">Datos de atención (se muestran en el portal de transparencia):</p>
      <div className="mt-1 grid gap-3 sm:grid-cols-3">
        {texto('direccion', 'Dirección', 200)}
        {texto('telefono', 'Teléfono', 50)}
        {texto('correo', 'Correo', 120)}
      </div>
      <p className="mt-4 text-sm text-[#6B6964]">Nombres para las firmas del informe PDF:</p>
      <div className="mt-1 grid gap-3 sm:grid-cols-2">
        {texto('firma_elaborado', 'Elaborado por', 120)}
        {texto('firma_aprobado', 'Aprobado por', 120)}
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={f.avisos} onChange={(e) => { setF({ ...f, avisos: e.target.checked }); setAviso(null); }} className="h-4 w-4" />
        Enviar avisos por correo
      </label>
      <button type="submit" className={`${boton} mt-3 bg-[#111] text-white`}>Guardar ajustes</button>
      <Mensaje a={aviso} />
    </form>
  );
};

const FilaCorreo: React.FC<{ u: AjustesResp['usuarios'][number] }> = ({ u }) => {
  const [correo, setCorreo] = useState(u.correo);
  const [guardado, setGuardado] = useState(u.correo);
  const [aviso, setAviso] = useState<Aviso>(null);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await sigemApi.guardarCorreo(u.id, correo.trim()); setGuardado(correo.trim()); setCorreo(correo.trim()); setAviso({ ok: true, texto: 'Guardado.' }); }
    catch (err) { setAviso({ ok: false, texto: errorMessage(err) }); }
  };
  return (
    <li className="py-2">
      <form onSubmit={guardar} className="flex flex-wrap items-center gap-2">
        <span className="w-full sm:w-64 text-sm font-semibold">{u.nombre} <span className="font-normal text-[#6B6964]">@{u.usuario}</span></span>
        <input type="email" maxLength={150} value={correo} onChange={(e) => { setCorreo(e.target.value); setAviso(null); }}
          aria-label={`Correo de ${u.nombre}`} placeholder="sin correo" className="flex-1 min-w-[13rem] rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm" />
        <button type="submit" disabled={correo.trim() === guardado} className={`${boton} border border-[#CFCCC6] bg-white`}>Guardar</button>
      </form>
      <Mensaje a={aviso} />
    </li>
  );
};

const Prueba: React.FC = () => {
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const probar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setAviso(null);
    try { await sigemApi.probarCorreo(correo.trim()); setAviso({ ok: true, texto: 'Enviado. Revise la bandeja de entrada (y la de spam).' }); }
    catch (err) { setAviso({ ok: false, texto: errorMessage(err) }); }
    finally { setEnviando(false); }
  };
  return (
    <form onSubmit={probar} className="mt-3">
      <div className="flex flex-wrap gap-2">
        <input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} aria-label="Correo para la prueba"
          placeholder="su correo" className="flex-1 min-w-[13rem] max-w-sm rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm" />
        <button type="submit" disabled={enviando} className={`${boton} bg-[#111] text-white`}>{enviando ? 'Enviando…' : 'Enviar correo de prueba'}</button>
      </div>
      <Mensaje a={aviso} />
    </form>
  );
};

/** Pantalla del administrador: datos del municipio y avisos por correo. */
export const AjustesView: React.FC<{ onGuardado: () => void }> = ({ onGuardado }) => {
  const [d, setD] = useState<AjustesResp | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    sigemApi.ajustes().then(setD).catch((e) => setError(errorMessage(e, 'No se pudo cargar.')));
  }, []);

  return (
    <div className="max-w-[69rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Ajustes del municipio</h1>
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {!d && !error && <Cargando />}
      {d && (
        <>
          <FormDatos inicial={d.datos} onGuardado={onGuardado} />

          <h2 className="mt-7 text-lg font-bold">Avisos por correo</h2>
          <div className={tarjeta}>
            <p className="font-bold" style={{ color: d.correo_configurado ? '#138A3E' : '#E8860C' }}>
              {d.correo_configurado ? '● La cuenta de envío está configurada' : '● Falta configurar la cuenta que envía los correos: todavía no se envía nada'}
            </p>
            <p className="mt-1 text-sm text-[#6B6964]">
              Se avisa cuando hay un avance o una reprogramación por aprobar, cuando se responde, cuando le asignan un proyecto a alguien y cuando escribe un vecino.
            </p>
            {d.correo_configurado && <Prueba />}
          </div>

          <h2 className="mt-7 text-lg font-bold">Correo de cada persona</h2>
          <p className="text-sm text-[#6B6964]">Solo reciben avisos quienes tengan un correo aquí.</p>
          <ul className={`${tarjeta} divide-y divide-[#EEECE7]`}>
            {d.usuarios.map((u) => <FilaCorreo key={u.id} u={u} />)}
          </ul>
        </>
      )}
    </div>
  );
};
