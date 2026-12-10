import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cargando } from './Carga';
import { AsignacionResp, errorMessage, fmtNum, sigemApi } from '../../services/sigem';

const select = 'w-full max-w-[19rem] rounded-md border border-[#CFCCC6] bg-white px-2.5 py-1.5 disabled:opacity-70';

/** Tabla de asignación: el Secretario asigna la dirección; el Director, el responsable operativo. */
export const AsignacionPOA: React.FC = () => {
  const [data, setData] = useState<AsignacionResp | null>(null);
  const [busca, setBusca] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const cargar = useCallback(async () => {
    try {
      setData(await sigemApi.asignacion());
    } catch (e) {
      setError(errorMessage(e, 'No se pudo cargar la asignación.'));
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const proyectos = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data?.proyectos ?? []).filter((p) => !q || p.nombre.toLowerCase().includes(q) || p.codigo_sigep.toLowerCase().includes(q));
  }, [data, busca]);

  const guardar = async (accion: Promise<unknown>, ok: string) => {
    setError(''); setAviso('');
    try {
      await accion;
      setAviso(ok);
    } catch (e) {
      setError(errorMessage(e));
    }
    await cargar();
  };

  if (!data) return error ? <p className="mt-4 text-[#6B6964]">{error}</p> : <Cargando />;

  return (
    <section className="mt-4">
      <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar"
        aria-label="Buscar por nombre o código"
        className="w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2.5 focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30" />
      {error && <p role="alert" className="mt-2 text-sm font-medium text-[#B3261E]">{error}</p>}
      {aviso && <p role="status" className="mt-2 text-sm font-medium text-[#138A3E]">{aviso}</p>}
      <div className="mt-3 overflow-x-auto bg-white rounded-xl border border-[#E1DED8]">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="text-left border-b border-[#E1DED8]">
              <th className="px-3 py-3 font-bold">Código</th>
              <th className="px-3 py-3 font-bold">Proyecto o actividad</th>
              <th className="px-3 py-3 font-bold text-right">Vigente</th>
              <th className="px-3 py-3 font-bold">Dirección</th>
              <th className="px-3 py-3 font-bold">Responsable operativo</th>
            </tr>
          </thead>
          <tbody>
            {proyectos.map((p) => {
              const opciones = data.responsables.filter((r) => r.direccion === p.direccion);
              const actual = opciones.some((r) => r.id === p.responsable_id);
              return (
                <tr key={p.id} className="border-b border-[#EEECE7] align-top">
                  <td className="px-3 py-2.5 text-[#55534F] whitespace-nowrap">
                    {p.codigo_sigep}
                    <div><span className="inline-block mt-1 rounded-full border border-[#CFCCC6] px-2 py-0.5 text-[0.7rem] font-semibold">SIGEP</span></div>
                  </td>
                  <td className="px-3 py-2.5 max-w-xs">{p.nombre}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(p.presupuesto_vigente)}</td>
                  <td className="px-3 py-2.5">
                    <select aria-label={`Dirección de ${p.nombre}`} className={select} value={p.direccion ?? ''}
                      disabled={!data.puede_asignar_direccion}
                      onChange={(e) => guardar(sigemApi.asignarDireccion(p.id, e.target.value), 'Dirección actualizada. Revise el responsable operativo.')}>
                      {!data.direcciones.includes(p.direccion ?? '') && <option value={p.direccion ?? ''}>{p.direccion ?? 'Sin dirección'}</option>}
                      {data.direcciones.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <select aria-label={`Responsable de ${p.nombre}`} className={select} value={p.responsable_id}
                      onChange={(e) => guardar(sigemApi.asignarResponsable(p.id, e.target.value), 'Responsable actualizado.')}>
                      {!actual && <option value={p.responsable_id}>{p.responsable_cargo ?? 'Sin asignar'}</option>}
                      {opciones.map((r) => <option key={r.id} value={r.id}>{r.cargo}</option>)}
                    </select>
                  </td>
                </tr>
              );
            })}
            {proyectos.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-[#6B6964]">Ningún proyecto coincide.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-[#6B6964]">{proyectos.length} de {data.proyectos.length} ítems</p>
    </section>
  );
};
