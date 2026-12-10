import React, { useCallback, useEffect, useState } from 'react';
import { BotonesRevision } from './BotonesRevision';
import { TarjetaReprogramacion } from './Reprogramaciones';
import { Reprogramacion, Revision, errorMessage, sigemApi } from '../../services/sigem';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ESTADOS = {
  pendiente: { label: 'Pendiente de aprobación', color: '#E8860C' },
  aprobado: { label: 'Aprobado', color: '#138A3E' },
  rechazado: { label: 'Rechazado', color: '#D9261C' },
};

const Tarjeta: React.FC<{ r: Revision; puedeAprobar: boolean; onCambio: () => void; onProyecto?: (id: string) => void }> = ({ r, puedeAprobar, onCambio, onProyecto }) => {
  const estado = ESTADOS[r.estado];

  return (
    <li className="bg-white rounded-lg border border-[#E1DED8] border-l-4 p-4" style={{ borderLeftColor: estado.color }}>
      {onProyecto && (
        <h2 className="font-bold leading-snug">
          <button onClick={() => onProyecto(r.project_id)} className="text-left hover:underline">{r.proyecto} ›</button>
        </h2>
      )}
      <p className="text-sm font-semibold">{r.tarea}</p>
      <p className="mt-1 text-sm">
        {MESES[r.mes - 1]}: de {Math.round(r.porcentaje_anterior)} % a <strong>{Math.round(r.porcentaje)} %</strong>
      </p>
      <p className="text-sm text-[#6B6964]">
        {r.registrado_por} · {new Date(r.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
        {r.archivos > 0 && ` · ${r.archivos} ${r.archivos === 1 ? 'respaldo adjunto' : 'respaldos adjuntos'}`}
      </p>
      <p className="mt-1 text-sm font-semibold" style={{ color: estado.color }}>
        {estado.label}{r.revisado_por && ` por ${r.revisado_por}`}
      </p>
      {r.observacion && <p className="text-sm">Motivo: {r.observacion}</p>}

      {puedeAprobar && r.estado === 'pendiente' && (
        <BotonesRevision onRevisar={async (aprobar, motivo) => { await sigemApi.revisar(r.id, aprobar, motivo); onCambio(); }}>
          {onProyecto && r.archivos > 0 && (
            <button onClick={() => onProyecto(r.project_id)} className="rounded-md px-3.5 py-2 text-sm font-bold border border-[#CFCCC6] bg-white">Ver respaldo</button>
          )}
        </BotonesRevision>
      )}
    </li>
  );
};

/** Historial de avances enviados, dentro del detalle de un proyecto. */
export const ListaRevisiones: React.FC<{ revisiones: Revision[]; puedeAprobar: boolean; onCambio: () => void }> = ({ revisiones, puedeAprobar, onCambio }) => {
  if (!revisiones.length) return null;
  return (
    <section className="mt-4">
      <h2 className="font-bold">Avances enviados</h2>
      <ul className="mt-2 space-y-2">
        {revisiones.map((r) => <Tarjeta key={r.id} r={r} puedeAprobar={puedeAprobar} onCambio={onCambio} />)}
      </ul>
    </section>
  );
};

/** Pantalla del director: todos los avances que esperan su aprobación. */
export const AprobacionesView: React.FC<{ onProyecto: (id: string) => void; onTotal: (n: number) => void }> = ({ onProyecto, onTotal }) => {
  const [lista, setLista] = useState<Revision[] | null>(null);
  const [pedidos, setPedidos] = useState<Reprogramacion[]>([]);
  const [error, setError] = useState('');

  const cargar = useCallback(() => {
    Promise.all([sigemApi.revisiones(), sigemApi.reprogramaciones()])
      .then(([r, p]) => { setLista(r); setPedidos(p); onTotal(r.length + p.length); setError(''); })
      .catch((e) => setError(errorMessage(e, 'No se pudieron cargar los pendientes.')));
  }, [onTotal]);
  useEffect(cargar, [cargar]);

  return (
    <div className="max-w-[69rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Por aprobar</h1>
      <p className="mt-1 text-sm sm:text-base text-[#6B6964]">Los avances y las reprogramaciones cuentan en el tablero recién cuando usted los aprueba.</p>
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {!lista && !error && <p className="mt-4 text-[#6B6964]">Cargando…</p>}
      {lista && (
        <>
        <h2 className="mt-5 text-lg font-bold">Avances ({lista.length})</h2>
        <ul className="mt-2 space-y-3">
          {lista.map((r) => <Tarjeta key={r.id} r={r} puedeAprobar onCambio={cargar} onProyecto={onProyecto} />)}
          {lista.length === 0 && <li className="bg-white rounded-lg border border-[#E1DED8] p-6 text-[#6B6964]">No hay avances pendientes.</li>}
        </ul>
        <h2 className="mt-6 text-lg font-bold">Reprogramaciones ({pedidos.length})</h2>
        <ul className="mt-2 space-y-3">
          {pedidos.map((r) => <TarjetaReprogramacion key={r.id} r={r} puedeAprobar onCambio={cargar} onProyecto={onProyecto} />)}
          {pedidos.length === 0 && <li className="bg-white rounded-lg border border-[#E1DED8] p-6 text-[#6B6964]">No hay reprogramaciones pendientes.</li>}
        </ul>
        </>
      )}
    </div>
  );
};
