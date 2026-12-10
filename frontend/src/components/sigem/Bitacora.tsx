import React, { useEffect, useState } from 'react';
import { Cargando } from './Carga';
import { RegistroBitacora, errorMessage, sigemApi } from '../../services/sigem';

/** Pantalla del administrador: quién cambió qué y cuándo. */
export const BitacoraView: React.FC = () => {
  const [buscar, setBuscar] = useState('');
  const [registros, setRegistros] = useState<RegistroBitacora[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState('');

  const cargar = (saltar: number) =>
    sigemApi.bitacora(buscar.trim(), saltar)
      .then((r) => { setRegistros((x) => (saltar ? [...x, ...r.registros] : r.registros)); setTotal(r.total); setError(''); })
      .catch((e) => setError(errorMessage(e, 'No se pudo cargar la bitácora.')));

  // Espera a que se termine de escribir antes de buscar
  useEffect(() => {
    const t = setTimeout(() => cargar(0), 300);
    return () => clearTimeout(t);
  }, [buscar]);

  return (
    <div className="max-w-[69rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Bitácora</h1>
      <p className="mt-1 text-sm sm:text-base text-[#6B6964]">Quién cambió qué y cuándo. Estos registros no se pueden borrar desde el sistema.</p>
      <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar en la bitácora"
        placeholder="Buscar por persona, acción o proyecto…" className="mt-4 w-full max-w-md rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm" />
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {total === null && !error && <Cargando />}
      <ul className="mt-3 space-y-2">
        {registros.map((r) => (
          <li key={r.id} className="bg-white rounded-lg border border-[#E1DED8] p-3">
            <div className="flex flex-wrap justify-between gap-x-3">
              <p className="font-bold">{r.accion}</p>
              <p className="text-sm text-[#6B6964]">{new Date(r.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}</p>
            </div>
            {r.detalle && <p className="text-sm break-words">{r.detalle}</p>}
            <p className="text-sm text-[#6B6964]">{r.usuario}</p>
          </li>
        ))}
        {total === 0 && (
          <li className="bg-white rounded-lg border border-[#E1DED8] p-6 text-[#6B6964]">
            {buscar ? 'No se encontró nada.' : 'Todavía no hay cambios registrados. Aparecerán desde ahora.'}
          </li>
        )}
      </ul>
      {total !== null && registros.length < total && (
        <button onClick={() => cargar(registros.length)} className="mt-3 rounded-md border border-[#CFCCC6] bg-white px-4 py-2 text-sm font-bold">
          Ver más ({total - registros.length} anteriores)
        </button>
      )}
    </div>
  );
};
