import React, { useState } from 'react';
import { ActividadEdit, Programacion, TareaPoa, errorMessage, sigemApi } from '../../services/sigem';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const campo = 'rounded-md border border-[#CFCCC6] bg-white px-2 py-1.5 text-sm font-normal';
const boton = 'rounded-md px-3.5 py-2 text-sm font-bold disabled:opacity-50';
const secundario = `${boton} border border-[#CFCCC6] bg-white`;

type Fila = { clave: number; codigo: string | null; nombre: string; mes_inicio: number; mes_fin: number; ponderacion: string };
type Actividad = { clave: number; codigo: string | null; nombre: string; tareas: Fila[] };

let contador = 0;
const tareaNueva = (): Fila => ({ clave: ++contador, codigo: null, nombre: '', mes_inicio: 1, mes_fin: 1, ponderacion: '' });

const desdeTareas = (tareas: TareaPoa[]): Actividad[] => {
  const lista: Actividad[] = [];
  tareas.forEach((t) => {
    let a = lista.find((x) => x.codigo === t.grupo_codigo);
    if (!a) { a = { clave: ++contador, codigo: t.grupo_codigo, nombre: t.grupo_nombre, tareas: [] }; lista.push(a); }
    a.tareas.push({ clave: ++contador, codigo: t.codigo, nombre: t.nombre, mes_inicio: t.mes_inicio, mes_fin: t.mes_fin, ponderacion: String(t.ponderacion) });
  });
  return lista.length ? lista : [{ clave: ++contador, codigo: null, nombre: '', tareas: [tareaNueva()] }];
};

const Editor: React.FC<{ id: string; tareas: TareaPoa[]; onGuardado: () => void; onCancelar: () => void }> = ({ id, tareas, onGuardado, onCancelar }) => {
  const [actividades, setActividades] = useState(() => desdeTareas(tareas));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const total = Math.round(actividades.reduce((s, a) => s + a.tareas.reduce((x, t) => x + (Number(t.ponderacion) || 0), 0), 0) * 10) / 10;
  const sumaBien = Math.abs(total - 100) <= 0.5;

  const cambiarActividad = (clave: number, f: (a: Actividad) => Actividad) =>
    setActividades((l) => l.map((a) => (a.clave === clave ? f(a) : a)));
  const cambiarTarea = (a: number, t: number, cambio: Partial<Fila>) =>
    cambiarActividad(a, (x) => ({ ...x, tareas: x.tareas.map((y) => (y.clave === t ? { ...y, ...cambio } : y)) }));

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    const datos: ActividadEdit[] = actividades.map((a) => ({
      codigo: a.codigo, nombre: a.nombre.trim(),
      tareas: a.tareas.map((t) => ({ codigo: t.codigo, nombre: t.nombre.trim(), mes_inicio: t.mes_inicio, mes_fin: t.mes_fin, ponderacion: Number(t.ponderacion) })),
    }));
    try {
      await sigemApi.guardarProgramacion(id, datos);
      onGuardado();
    } catch (err) {
      setError(errorMessage(err, 'No se pudo guardar la programación.'));
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="no-print mt-3 rounded-xl border border-[#E1DED8] bg-white p-4">
      <h2 className="font-bold">Programar actividades y tareas</h2>
      <p className="text-sm text-[#6B6964]">El peso indica cuánto vale cada tarea dentro del proyecto. Todos juntos deben sumar 100 %.</p>

      {actividades.map((a, n) => (
        <fieldset key={a.clave} className="mt-3 rounded-lg border border-[#E1DED8] p-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex-1 min-w-[14rem] text-sm font-bold">
              Actividad {n + 1}
              <input required maxLength={200} value={a.nombre} onChange={(e) => cambiarActividad(a.clave, (x) => ({ ...x, nombre: e.target.value }))} className={`${campo} mt-1 block w-full`} />
            </label>
            {actividades.length > 1 && (
              <button type="button" onClick={() => setActividades((l) => l.filter((x) => x.clave !== a.clave))} className="text-sm font-semibold text-[#B3261E] py-2">Quitar actividad</button>
            )}
          </div>
          {a.tareas.map((t) => (
            <div key={t.clave} className="mt-2 flex flex-wrap items-end gap-2 border-t border-[#EEECE7] pt-2">
              <label className="flex-[1_1_14rem] text-xs font-semibold">
                Tarea
                <input required maxLength={255} value={t.nombre} onChange={(e) => cambiarTarea(a.clave, t.clave, { nombre: e.target.value })} className={`${campo} mt-1 block w-full`} />
              </label>
              <label className="text-xs font-semibold">
                Inicio
                <select value={t.mes_inicio} onChange={(e) => { const v = Number(e.target.value); cambiarTarea(a.clave, t.clave, { mes_inicio: v, mes_fin: Math.max(v, t.mes_fin) }); }} className={`${campo} mt-1 block`}>
                  {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold">
                Término
                <select value={t.mes_fin} onChange={(e) => cambiarTarea(a.clave, t.clave, { mes_fin: Number(e.target.value) })} className={`${campo} mt-1 block`}>
                  {MESES.map((m, i) => i + 1 >= t.mes_inicio && <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </label>
              <label className="w-24 text-xs font-semibold">
                Peso (%)
                <input required type="number" min={0.1} max={100} step="any" value={t.ponderacion} onChange={(e) => cambiarTarea(a.clave, t.clave, { ponderacion: e.target.value })} className={`${campo} mt-1 block w-full`} />
              </label>
              {a.tareas.length > 1 && (
                <button type="button" aria-label={`Quitar tarea ${t.nombre}`} onClick={() => cambiarActividad(a.clave, (x) => ({ ...x, tareas: x.tareas.filter((y) => y.clave !== t.clave) }))} className="text-sm font-semibold text-[#B3261E] py-2">Quitar</button>
              )}
            </div>
          ))}
          <button type="button" onClick={() => cambiarActividad(a.clave, (x) => ({ ...x, tareas: [...x.tareas, tareaNueva()] }))} className="mt-2 text-sm font-bold underline">+ Agregar tarea</button>
        </fieldset>
      ))}
      <button type="button" onClick={() => setActividades((l) => [...l, { clave: ++contador, codigo: null, nombre: '', tareas: [tareaNueva()] }])} className={`${secundario} mt-3`}>+ Agregar actividad</button>

      <p className={`mt-3 text-sm font-bold ${sumaBien ? 'text-[#138A3E]' : 'text-[#B3261E]'}`}>Los pesos suman {total} %{sumaBien ? ' ✓' : ' (deben sumar 100 %)'}</p>
      <div className="mt-2 flex gap-2">
        <button type="submit" disabled={guardando || !sumaBien} className={`${boton} bg-[#111] text-white`}>Guardar programación</button>
        <button type="button" onClick={onCancelar} className={secundario}>Cancelar</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">{error}</p>}
    </form>
  );
};

/** Barra de programación del proyecto: editar, aprobar como línea base o reabrir. */
export const BarraProgramacion: React.FC<{ id: string; tareas: TareaPoa[]; prog: Programacion; onCambio: () => void }> = ({ id, tareas, prog, onCambio }) => {
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState('');

  const accion = async (pregunta: string, f: () => Promise<unknown>) => {
    if (!window.confirm(pregunta)) return;
    setError('');
    try { await f(); onCambio(); } catch (e) { setError(errorMessage(e)); }
  };

  if (editando && prog.puede_programar) {
    return <Editor id={id} tareas={tareas} onCancelar={() => setEditando(false)} onGuardado={() => { setEditando(false); onCambio(); }} />;
  }
  const lb = prog.linea_base;
  return (
    <div className="no-print mt-3 flex flex-wrap items-center gap-2">
      {lb && <p className="text-sm font-semibold text-[#138A3E]">✓ Programación aprobada por {lb.aprobado_por} el {new Date(lb.creado).toLocaleDateString('es-BO')}</p>}
      {prog.puede_programar && (
        <button onClick={() => setEditando(true)} className={secundario}>{tareas.length ? 'Editar programación' : 'Programar proyecto'}</button>
      )}
      {!lb && prog.puede_aprobar && tareas.length > 0 && (
        <button className={`${boton} bg-[#138A3E] text-white`}
          onClick={() => accion('¿Aprobar esta programación como línea base? Después las fechas solo cambiarán con una reprogramación.', () => sigemApi.aprobarLineaBase(id))}>
          Aprobar programación
        </button>
      )}
      {prog.puede_reabrir && (
        <button className={secundario} onClick={() => accion('¿Reabrir la programación? Se borrará la línea base aprobada.', () => sigemApi.reabrirProgramacion(id))}>Reabrir</button>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{error}</p>}
    </div>
  );
};
