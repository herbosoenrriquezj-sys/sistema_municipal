import React, { useCallback, useEffect, useState } from 'react';
import { Cargando } from './Carga';
import { Consulta, ConsultasResp, errorMessage, sigemApi } from '../../services/sigem';

const boton = 'rounded-md px-3.5 py-2 text-sm font-bold disabled:opacity-50';

const Tarjeta: React.FC<{ c: Consulta; onCambio: () => void }> = ({ c, onCambio }) => {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try { await sigemApi.responderConsulta(c.id, texto.trim()); onCambio(); } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <li className="bg-white rounded-lg border border-[#E1DED8] border-l-4 p-4" style={{ borderLeftColor: c.respuesta ? '#138A3E' : '#E8860C' }}>
      <p className="font-bold">{c.nombre} · {c.comunidad}</p>
      <p className="text-sm text-[#6B6964]">{c.contacto} · {new Date(c.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}</p>
      {c.proyecto && <p className="text-sm font-semibold">Sobre: {c.proyecto}</p>}
      <p className="mt-1 text-sm whitespace-pre-wrap">{c.mensaje}</p>
      {c.respuesta ? (
        <p className="mt-2 text-sm text-[#138A3E] font-semibold">Atendida: {c.respuesta}</p>
      ) : (
        <form onSubmit={guardar} className="mt-2 flex flex-wrap gap-2">
          <input required minLength={3} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Cómo se atendió"
            placeholder="¿Cómo se atendió? Ej.: se llamó al vecino y se explicó…" className="flex-1 min-w-[15rem] rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm" />
          <button type="submit" className={`${boton} bg-[#111] text-white`}>Marcar como atendida</button>
        </form>
      )}
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-[#B3261E]">{error}</p>}
    </li>
  );
};

/** Pantalla del administrador: publicar el portal y atender las consultas de los vecinos. */
export const TransparenciaView: React.FC = () => {
  const [d, setD] = useState<ConsultasResp | null>(null);
  const [error, setError] = useState('');
  const cargar = useCallback(() => {
    sigemApi.consultas()
      .then((r) => { setD(r); setError(''); })
      .catch((e) => setError(errorMessage(e, 'No se pudo cargar.')));
  }, []);
  useEffect(cargar, [cargar]);

  const publicar = async (activo: boolean) => {
    const pregunta = activo
      ? '¿Publicar el portal? Cualquier persona podrá ver el presupuesto y los proyectos sin contraseña.'
      : '¿Ocultar el portal? Los vecinos dejarán de verlo.';
    if (!window.confirm(pregunta)) return;
    try { await sigemApi.publicarPortal(activo); cargar(); } catch (e) { setError(errorMessage(e)); }
  };

  const enlace = `${window.location.origin}/transparencia`;
  return (
    <div className="max-w-[69rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Portal de transparencia</h1>
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {!d && !error && <Cargando />}
      {d && (
        <>
          <div className="mt-4 bg-white rounded-xl border border-[#E1DED8] p-4">
            <p className="font-bold" style={{ color: d.portal_activo ? '#138A3E' : '#E8860C' }}>
              {d.portal_activo ? '● Publicado: los vecinos pueden verlo' : '● Sin publicar: solo usted puede verlo'}
            </p>
            <p className="mt-1 text-sm break-all">Dirección para compartir: <strong>{enlace}</strong></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="/transparencia" target="_blank" rel="noopener" className={`${boton} border border-[#CFCCC6] bg-white`}>Ver el portal</a>
              <button onClick={() => publicar(!d.portal_activo)} className={`${boton} ${d.portal_activo ? 'border border-[#D9261C] text-[#D9261C] bg-white' : 'bg-[#138A3E] text-white'}`}>
                {d.portal_activo ? 'Ocultar portal' : 'Publicar portal'}
              </button>
            </div>
          </div>
          <h2 className="mt-6 text-lg font-bold">Consultas de vecinos ({d.consultas.filter((c) => !c.respuesta).length} sin atender)</h2>
          <ul className="mt-2 space-y-3">
            {d.consultas.map((c) => <Tarjeta key={c.id} c={c} onCambio={cargar} />)}
            {d.consultas.length === 0 && <li className="bg-white rounded-lg border border-[#E1DED8] p-6 text-[#6B6964]">Todavía no llegaron consultas.</li>}
          </ul>
        </>
      )}
    </div>
  );
};
