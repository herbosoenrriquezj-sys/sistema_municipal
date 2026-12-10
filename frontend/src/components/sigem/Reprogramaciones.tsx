import React, { useState } from 'react';
import { BotonesRevision } from './BotonesRevision';
import { CAUSAS_ATRASO, Reprogramacion, TareaPoa, errorMessage, sigemApi } from '../../services/sigem';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ESTADOS = {
  pendiente: { label: 'Pendiente de aprobación', color: '#E8860C' },
  aprobado: { label: 'Aprobada', color: '#138A3E' },
  rechazado: { label: 'Rechazada', color: '#D9261C' },
};
const suma = (v: number[]) => v.reduce((a, b) => a + b, 0);
const atrasoDe = (t: TareaPoa, mes: number) => Math.min(100, suma(t.programado.slice(0, mes))) - suma(t.ejecutado.slice(0, mes));

export const TarjetaReprogramacion: React.FC<{ r: Reprogramacion; puedeAprobar: boolean; onCambio: () => void; onProyecto?: (id: string) => void }> = ({ r, puedeAprobar, onCambio, onProyecto }) => {
  const estado = ESTADOS[r.estado];
  return (
    <li className="bg-white rounded-lg border border-[#E1DED8] border-l-4 p-4" style={{ borderLeftColor: estado.color }}>
      {onProyecto && (
        <h3 className="font-bold leading-snug">
          <button onClick={() => onProyecto(r.project_id)} className="text-left hover:underline">{r.proyecto} ›</button>
        </h3>
      )}
      <p className="text-sm font-semibold">{r.tarea}</p>
      <p className="mt-1 text-sm">
        Terminaba en {MESES[r.mes_fin_anterior - 1]}. Pide hacer lo que falta {r.desde === r.hasta ? `en ${MESES[r.desde - 1]}` : `de ${MESES[r.desde - 1]} a ${MESES[r.hasta - 1]}`}.
        {r.atraso >= 1 && ` Atraso: ${Math.round(r.atraso)} %.`}
      </p>
      <p className="mt-1 text-sm"><strong>Causa:</strong> {r.causa}. {r.justificacion}</p>
      <p className="text-sm"><strong>Cómo se corregirá:</strong> {r.medida}</p>
      <p className="mt-1 text-sm text-[#6B6964]">
        {r.solicitado_por} · {new Date(r.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
      </p>
      <p className="mt-1 text-sm font-semibold" style={{ color: estado.color }}>
        {estado.label}{r.revisado_por && ` por ${r.revisado_por}`}
      </p>
      {r.observacion && <p className="text-sm">Motivo: {r.observacion}</p>}
      {puedeAprobar && r.estado === 'pendiente' && (
        <BotonesRevision onRevisar={async (aprobar, motivo) => { await sigemApi.revisarReprogramacion(r.id, aprobar, motivo); onCambio(); }} />
      )}
    </li>
  );
};

const Formulario: React.FC<{ id: string; atrasadas: TareaPoa[]; mesCorte: number; onEnviado: () => void; onCancelar: () => void }> = ({ id, atrasadas, mesCorte, onEnviado, onCancelar }) => {
  const inicio = Math.min(12, mesCorte + 1);
  const [codigo, setCodigo] = useState(atrasadas[0].codigo);
  const [causa, setCausa] = useState('');
  const [justificacion, setJustificacion] = useState('');
  const [medida, setMedida] = useState('');
  const [desde, setDesde] = useState(inicio);
  const [hasta, setHasta] = useState(inicio);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await sigemApi.pedirReprogramacion(id, { codigo, causa, justificacion: justificacion.trim(), medida: medida.trim(), desde, hasta });
      onEnviado();
    } catch (err) {
      setError(errorMessage(err, 'No se pudo enviar el pedido.'));
      setEnviando(false);
    }
  };

  const campo = 'mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal';
  return (
    <form onSubmit={enviar} className="no-print mt-3 rounded-xl border border-[#E1DED8] bg-white p-4">
      <h2 className="font-bold">Explicar atraso y pedir reprogramación</h2>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold sm:col-span-2">
          Tarea atrasada
          <select value={codigo} onChange={(e) => setCodigo(e.target.value)} className={campo}>
            {atrasadas.map((t) => <option key={t.codigo} value={t.codigo}>{t.grupo_nombre}: {t.nombre} (atraso {Math.round(atrasoDe(t, mesCorte))} %)</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Causa del atraso
          <select required value={causa} onChange={(e) => setCausa(e.target.value)} className={campo}>
            <option value="">Elija una…</option>
            {CAUSAS_ATRASO.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          ¿Qué pasó?
          <textarea required minLength={10} maxLength={1000} rows={3} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} className={campo} />
        </label>
        <label className="text-sm font-semibold">
          ¿Cómo se va a corregir?
          <textarea required minLength={5} maxLength={1000} rows={3} value={medida} onChange={(e) => setMedida(e.target.value)} className={campo} />
        </label>
        <label className="text-sm font-semibold">
          Lo que falta se hará desde
          <select value={desde} onChange={(e) => { const v = Number(e.target.value); setDesde(v); setHasta((h) => Math.max(h, v)); }} className={campo}>
            {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Hasta
          <select value={hasta} onChange={(e) => setHasta(Number(e.target.value))} className={campo}>
            {MESES.map((m, i) => i + 1 >= desde && <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={enviando} className="rounded-md bg-[#111] text-white px-3.5 py-2 text-sm font-bold disabled:opacity-50">Enviar a mi director</button>
        <button type="button" onClick={onCancelar} className="rounded-md border border-[#CFCCC6] bg-white px-3.5 py-2 text-sm font-bold">Cancelar</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">{error}</p>}
    </form>
  );
};

/** Dentro del detalle del proyecto: botón para pedir reprogramación e historial de pedidos. */
export const Reprogramaciones: React.FC<{
  id: string; tareas: TareaPoa[]; mesCorte: number; lista: Reprogramacion[];
  puedePedir: boolean; puedeAprobar: boolean; onCambio: () => void;
}> = ({ id, tareas, mesCorte, lista, puedePedir, puedeAprobar, onCambio }) => {
  const [abierto, setAbierto] = useState(false);
  const atrasadas = tareas.filter((t) => atrasoDe(t, mesCorte) >= 1);
  return (
    <>
      {puedePedir && atrasadas.length > 0 && (abierto ? (
        <Formulario id={id} atrasadas={atrasadas} mesCorte={mesCorte} onCancelar={() => setAbierto(false)}
          onEnviado={() => { setAbierto(false); onCambio(); }} />
      ) : (
        <button onClick={() => setAbierto(true)} className="no-print mt-3 rounded-md border border-[#E8860C] bg-white px-3.5 py-2 text-sm font-bold">
          {atrasadas.length === 1 ? 'Hay 1 tarea atrasada' : `Hay ${atrasadas.length} tareas atrasadas`}: explicar y pedir reprogramación
        </button>
      ))}
      {lista.length > 0 && (
        <section className="mt-4">
          <h2 className="font-bold">Reprogramaciones</h2>
          <ul className="mt-2 space-y-2">
            {lista.map((r) => <TarjetaReprogramacion key={r.id} r={r} puedeAprobar={puedeAprobar} onCambio={onCambio} />)}
          </ul>
        </section>
      )}
    </>
  );
};
