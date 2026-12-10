import React, { useCallback, useEffect, useState } from 'react';
import { Cargando } from './Carga';
import { ESTADO_COLOR, ESTADO_LABEL, IndicadorDatos, Indicador, Objetivo, ObjetivosResp, errorMessage, sigemApi } from '../../services/sigem';

const campo = 'mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal';
const boton = 'rounded-md px-3.5 py-2 text-sm font-bold disabled:opacity-50';
const principal = `${boton} bg-[#111] text-white`;
const secundario = `${boton} border border-[#CFCCC6] bg-white`;
const num = (n: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(n);

/** Envía un formulario y muestra el error si falla. */
const useEnvio = (alTerminar: () => void) => {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const enviar = async (f: () => Promise<unknown>) => {
    setEnviando(true);
    setError('');
    try { await f(); alTerminar(); } catch (e) { setError(errorMessage(e)); setEnviando(false); }
  };
  return { enviando, error, enviar };
};

const FormObjetivo: React.FC<{ areas: ObjetivosResp['areas']; objetivo?: Objetivo; onListo: () => void; onCancelar: () => void }> = ({ areas, objetivo, onListo, onCancelar }) => {
  const [area, setArea] = useState(objetivo?.area_id ?? '');
  const [descripcion, setDescripcion] = useState(objetivo?.descripcion ?? '');
  const { enviando, error, enviar } = useEnvio(onListo);
  return (
    <form className="mt-3 rounded-xl border border-[#E1DED8] bg-white p-4"
      onSubmit={(e) => { e.preventDefault(); enviar(() => sigemApi.guardarObjetivo(objetivo?.id ?? null, area, descripcion.trim())); }}>
      <h2 className="font-bold">{objetivo ? 'Editar objetivo' : 'Nuevo objetivo'}</h2>
      <label className="mt-2 block text-sm font-semibold">
        Área
        <select required value={area} onChange={(e) => setArea(e.target.value)} className={campo}>
          <option value="">Elija un área…</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
      </label>
      <label className="mt-2 block text-sm font-semibold">
        ¿Qué quiere lograr el municipio?
        <textarea required minLength={5} maxLength={1000} rows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Ejemplo: Ampliar el acceso al agua potable en las comunidades" className={campo} />
      </label>
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={enviando} className={principal}>Guardar</button>
        <button type="button" onClick={onCancelar} className={secundario}>Cancelar</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">{error}</p>}
    </form>
  );
};

const FormIndicador: React.FC<{ data: ObjetivosResp; objetivo: Objetivo; indicador?: Indicador; onListo: () => void; onCancelar: () => void }> = ({ data, objetivo, indicador, onListo, onCancelar }) => {
  const [nombre, setNombre] = useState(indicador?.nombre ?? '');
  const [unidad, setUnidad] = useState(indicador?.unidad ?? '');
  const [base, setBase] = useState(String(indicador?.linea_base ?? 0));
  const [meta, setMeta] = useState(indicador ? String(indicador.meta) : '');
  const [tipo, setTipo] = useState<IndicadorDatos['tipo']>(indicador?.tipo ?? 'manual');
  const [actual, setActual] = useState(indicador?.tipo === 'manual' && indicador.actual != null ? String(indicador.actual) : '');
  const [fuente, setFuente] = useState(indicador?.fuente ?? '');
  const [elegidos, setElegidos] = useState<string[]>(indicador?.proyectos.map((p) => p.id) ?? []);
  const [todos, setTodos] = useState(false);
  const { enviando, error, enviar } = useEnvio(onListo);
  const proyectos = data.proyectos.filter((p) => todos || p.area_id === objetivo.area_id || elegidos.includes(p.id));

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    enviar(() => sigemApi.guardarIndicador(objetivo.id, indicador?.id ?? null, {
      nombre: nombre.trim(), unidad: unidad.trim(), linea_base: Number(base), meta: Number(meta), tipo,
      actual: tipo === 'manual' && actual !== '' ? Number(actual) : null, fuente: fuente.trim(), proyecto_ids: elegidos,
    }));
  };

  return (
    <form onSubmit={guardar} className="mt-3 rounded-lg border-2 border-[#CFCCC6] p-3">
      <h3 className="font-bold">{indicador ? 'Editar indicador' : 'Nuevo indicador'}</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          ¿Qué se va a medir?
          <input required minLength={3} maxLength={200} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Familias con agua potable" className={campo} />
        </label>
        <label className="text-sm font-semibold">
          Unidad
          <input required maxLength={50} value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="familias, %, km…" className={campo} />
        </label>
        <label className="text-sm font-semibold">
          Valor al empezar
          <input required type="number" step="any" value={base} onChange={(e) => setBase(e.target.value)} className={campo} />
        </label>
        <label className="text-sm font-semibold">
          Meta
          <input required type="number" step="any" value={meta} onChange={(e) => setMeta(e.target.value)} className={campo} />
        </label>
        <label className="text-sm font-semibold">
          ¿Cómo se calcula el avance?
          <select value={tipo} onChange={(e) => setTipo(e.target.value as IndicadorDatos['tipo'])} className={campo}>
            <option value="manual">Yo escribo el valor actual</option>
            <option value="proyectos">Automático, según las tareas de los proyectos</option>
          </select>
        </label>
        {tipo === 'manual' && (
          <label className="text-sm font-semibold">
            Valor actual
            <input type="number" step="any" value={actual} onChange={(e) => setActual(e.target.value)} className={campo} />
          </label>
        )}
        <label className="text-sm font-semibold sm:col-span-2">
          ¿De dónde sale el dato? (opcional)
          <input maxLength={255} value={fuente} onChange={(e) => setFuente(e.target.value)} placeholder="Informe de la unidad de saneamiento" className={campo} />
        </label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-sm font-semibold">Proyectos que ayudan a cumplirlo ({elegidos.length} elegidos)</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Mostrar proyectos de todas las áreas
        </label>
        <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-[#E1DED8] p-2">
          {proyectos.map((p) => (
            <label key={p.id} className="flex items-start gap-2 py-0.5 text-sm">
              <input type="checkbox" className="mt-1" checked={elegidos.includes(p.id)}
                onChange={(e) => setElegidos((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
              <span>
                {p.nombre}
                {p.indicador_id && p.indicador_id !== indicador?.id && <span className="text-[#8A8882]"> (está en otro indicador; se moverá aquí)</span>}
              </span>
            </label>
          ))}
          {proyectos.length === 0 && <p className="text-sm text-[#6B6964]">Esta área no tiene proyectos.</p>}
        </div>
      </fieldset>
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={enviando} className={principal}>Guardar indicador</button>
        <button type="button" onClick={onCancelar} className={secundario}>Cancelar</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">{error}</p>}
    </form>
  );
};

const FilaIndicador: React.FC<{ i: Indicador; puedeEditar: boolean; onEditar: () => void; onEliminar: () => void; onProyecto: (id: string) => void }> = ({ i, puedeEditar, onEditar, onEliminar, onProyecto }) => (
  <li className="border-t border-[#EEECE7] py-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <p className="font-semibold">{i.nombre}</p>
      <p className="text-sm font-bold" style={{ color: ESTADO_COLOR[i.estado] }}>
        {i.avance == null ? 'Sin dato todavía' : `${num(i.avance)} % · ${ESTADO_LABEL[i.estado]}`}
      </p>
    </div>
    <div className="mt-1 h-2.5 rounded-full bg-[#ECE9E3] overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, i.avance ?? 0)}%`, background: ESTADO_COLOR[i.estado] }} />
    </div>
    <p className="mt-1 text-sm text-[#6B6964]">
      Empezó en {num(i.linea_base)} · {i.actual == null ? 'sin valor actual' : `va en ${num(i.actual)}`} · meta {num(i.meta)} {i.unidad}
      {i.tipo === 'proyectos' && ' · calculado según los proyectos'}
      {i.fuente && ` · Fuente: ${i.fuente}`}
    </p>
    {i.proyectos.length > 0 && (
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">{i.proyectos.length === 1 ? '1 proyecto' : `${i.proyectos.length} proyectos`}</summary>
        <ul className="mt-1 ml-4">
          {i.proyectos.map((p) => <li key={p.id}><button onClick={() => onProyecto(p.id)} className="text-left hover:underline">{p.nombre} ›</button></li>)}
        </ul>
      </details>
    )}
    {puedeEditar && (
      <div className="no-print mt-1 flex gap-4 text-sm font-semibold">
        <button onClick={onEditar} className="underline">Editar o actualizar valor</button>
        <button onClick={onEliminar} className="text-[#B3261E]">Eliminar</button>
      </div>
    )}
  </li>
);

export const ObjetivosView: React.FC<{ gestion: number; onProyecto: (id: string) => void }> = ({ gestion, onProyecto }) => {
  const [data, setData] = useState<ObjetivosResp | null>(null);
  const [error, setError] = useState('');
  // Qué formulario está abierto: 'nuevo', 'obj:<id>', 'ind:<objetivo>' o 'edit:<indicador>'
  const [abierto, setAbierto] = useState('');

  const cargar = useCallback(() => {
    sigemApi.objetivos()
      .then((r) => { setData(r); setError(''); })
      .catch((e) => setError(errorMessage(e, 'No se pudieron cargar los objetivos.')));
  }, []);
  useEffect(cargar, [cargar]);

  const listo = () => { setAbierto(''); cargar(); };
  const cerrar = () => setAbierto('');
  const eliminar = async (pregunta: string, f: () => Promise<unknown>) => {
    if (!window.confirm(pregunta)) return;
    try { await f(); cargar(); } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="max-w-[69rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Objetivos e indicadores {gestion}</h1>
      <p className="mt-1 text-sm sm:text-base text-[#6B6964]">Lo que el municipio quiere lograr y cuánto se ha avanzado.</p>
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {!data && !error && <Cargando />}
      {data && (
        <>
          {data.puede_editar && (abierto === 'nuevo'
            ? <FormObjetivo areas={data.areas} onListo={listo} onCancelar={cerrar} />
            : <button onClick={() => setAbierto('nuevo')} className={`${principal} no-print mt-4`}>+ Nuevo objetivo</button>)}
          {data.objetivos.length === 0 && (
            <p className="mt-4 bg-white rounded-lg border border-[#E1DED8] p-6 text-[#6B6964]">
              Todavía no hay objetivos cargados.{data.puede_editar && ' Empiece con el botón "Nuevo objetivo" y después agréguele sus indicadores.'}
            </p>
          )}
          {data.objetivos.map((o) => (
            <section key={o.id} className="mt-4 bg-white rounded-xl border border-[#E1DED8] p-4">
              {abierto === `obj:${o.id}` ? (
                <FormObjetivo areas={data.areas} objetivo={o} onListo={listo} onCancelar={cerrar} />
              ) : (
                <>
                  <p className="text-sm text-[#8A8882]">{o.codigo} · {o.area}</p>
                  <h2 className="text-lg font-bold leading-snug">{o.descripcion}</h2>
                  {data.puede_editar && (
                    <div className="no-print mt-1 flex gap-4 text-sm font-semibold">
                      <button onClick={() => setAbierto(`obj:${o.id}`)} className="underline">Editar objetivo</button>
                      <button className="text-[#B3261E]" onClick={() => eliminar('¿Eliminar este objetivo y sus indicadores?', () => sigemApi.eliminarObjetivo(o.id))}>Eliminar objetivo</button>
                    </div>
                  )}
                </>
              )}
              <ul className="mt-3">
                {o.indicadores.map((i) => (abierto === `edit:${i.id}` ? (
                  <li key={i.id}><FormIndicador data={data} objetivo={o} indicador={i} onListo={listo} onCancelar={cerrar} /></li>
                ) : (
                  <FilaIndicador key={i.id} i={i} puedeEditar={data.puede_editar} onProyecto={onProyecto}
                    onEditar={() => setAbierto(`edit:${i.id}`)}
                    onEliminar={() => eliminar('¿Eliminar este indicador?', () => sigemApi.eliminarIndicador(i.id))} />
                )))}
              </ul>
              {data.puede_editar && (abierto === `ind:${o.id}`
                ? <FormIndicador data={data} objetivo={o} onListo={listo} onCancelar={cerrar} />
                : <button onClick={() => setAbierto(`ind:${o.id}`)} className={`${secundario} no-print mt-2`}>+ Agregar indicador</button>)}
            </section>
          ))}
        </>
      )}
    </div>
  );
};
