import React, { useEffect, useRef, useState } from 'react';
import { Cargando } from './Carga';
import { BotonGuardar } from './BotonGuardar';
import { ListaRespaldos, obtenerUbicacion, reducirFoto } from './Respaldos';
import { ListaRevisiones } from './Revisiones';
import { Reprogramaciones } from './Reprogramaciones';
import { Cronograma } from './Cronograma';
import { SemaforoProyecto } from './SemaforoProyecto';
import { BarraProgramacion } from './EditorProgramacion';
import { DetalleProyecto, ESTADO_COLOR, Programacion, TareaPoa, errorMessage, estadoDe, fmtNum, fmtPct, sigemApi } from '../../services/sigem';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const suma = (v: number[]) => v.reduce((a, b) => a + b, 0);

const TablaP2A: React.FC<{ tareas: TareaPoa[]; mes: number }> = ({ tareas, mes }) => {
  if (!tareas.length) return <p className="p-6 text-[#6B6964]">Este proyecto todavía no tiene programación física registrada.</p>;
  const marca = (i: number) => (i + 1 === mes ? 'border-x border-[#111]' : '');
  return (
    <table className="w-full min-w-[1000px] text-sm">
      <thead>
        <tr className="text-left border-b border-[#E1DED8]">
          <th className="px-2 py-2.5">Código</th><th className="px-2">Actividades y tareas</th><th className="px-2">Inicio</th>
          <th className="px-2">Término</th><th className="px-2 text-right">Pond.</th><th />
          {MESES.map((m, i) => <th key={m} className={`px-1.5 text-center ${marca(i)}`}>{m}</th>)}
          <th className="px-2 text-right">Acum.</th>
        </tr>
      </thead>
      <tbody>
        {tareas.map((t, n) => {
          const prog = Math.min(100, suma(t.programado));
          const ejec = Math.min(100, suma(t.ejecutado.slice(0, mes)));
          const aLaFecha = suma(t.programado.slice(0, mes));
          const estado = estadoDe(aLaFecha ? (ejec / Math.min(100, aLaFecha)) * 100 : null);
          return (
            <React.Fragment key={t.codigo}>
              {t.grupo_codigo !== tareas[n - 1]?.grupo_codigo && (
                <tr className="border-b border-[#EEECE7] font-bold">
                  <td className="px-2 py-2 font-mono text-xs text-[#6B6964]">{t.grupo_codigo}</td>
                  <td colSpan={18} className="px-2">{t.grupo_nombre}</td>
                </tr>
              )}
              <tr>
                <td rowSpan={2} className="px-2 py-1 align-top font-mono text-xs text-[#6B6964] border-b border-[#EEECE7]">{t.codigo}</td>
                <td rowSpan={2} className="px-2 py-1 align-top border-b border-[#EEECE7]">{t.nombre}</td>
                <td rowSpan={2} className="px-2 py-1 align-top border-b border-[#EEECE7]">{MESES[t.mes_inicio - 1]}</td>
                <td rowSpan={2} className="px-2 py-1 align-top border-b border-[#EEECE7]">{MESES[t.mes_fin - 1]}</td>
                <td rowSpan={2} className="px-2 py-1 align-top text-right whitespace-nowrap border-b border-[#EEECE7]">{fmtPct(t.ponderacion)}</td>
                <td className="px-1 font-semibold">P</td>
                {t.programado.map((v, i) => <td key={i} className={`px-1.5 py-1 text-center tabular-nums ${v ? 'bg-[#ECE9E3]' : ''} ${marca(i)}`}>{v ? Math.round(v) : ''}</td>)}
                <td className="px-2 text-right tabular-nums">{Math.round(prog)}%</td>
              </tr>
              <tr className="border-b border-[#EEECE7]">
                <td className="px-1 font-semibold">E</td>
                {t.ejecutado.map((v, i) => <td key={i} className={`px-1.5 py-1 text-center tabular-nums ${marca(i)}`}>{i < mes && v ? Math.round(v) : ''}</td>)}
                <td className="px-2 text-right tabular-nums whitespace-nowrap">
                  <span className="inline-block w-2.5 h-2.5 rounded-full mr-1" style={{ background: ESTADO_COLOR[estado] }} />{Math.round(ejec)}%
                </td>
              </tr>
            </React.Fragment>
          );
        })}
      </tbody>
    </table>
  );
};

const TablaForma5: React.FC<{ filas: DetalleProyecto['forma5'] }> = ({ filas }) => (
  <table className="w-full min-w-[640px] text-sm">
    <thead>
      <tr className="text-right border-b border-[#E1DED8]">
        <th className="px-3 py-2.5 text-left">Mes</th><th className="px-3">Programado (Bs)</th><th className="px-3">Ejecutado (Bs)</th>
        <th className="px-3">Prog. acumulado</th><th className="px-3">Ejec. acumulado</th><th className="px-3">Índice</th>
      </tr>
    </thead>
    <tbody>
      {filas.map((f) => {
        const idx = f.ejec_acumulado != null && f.prog_acumulado ? (f.ejec_acumulado / f.prog_acumulado) * 100 : null;
        return (
          <tr key={f.mes} className="border-b border-[#EEECE7] text-right tabular-nums">
            <td className="px-3 py-2 text-left font-semibold">{f.mes}</td>
            <td className="px-3">{fmtNum(f.programado)}</td>
            <td className="px-3">{f.ejecutado == null ? '—' : fmtNum(f.ejecutado)}</td>
            <td className="px-3">{fmtNum(f.prog_acumulado)}</td>
            <td className="px-3">{f.ejec_acumulado == null ? '—' : fmtNum(f.ejec_acumulado)}</td>
            <td className="px-3 whitespace-nowrap">
              {idx == null ? '—' : <><span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style={{ background: ESTADO_COLOR[estadoDe(idx)] }} />{fmtPct(idx)}</>}
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

const RegistrarAvance: React.FC<{ id: string; tareas: TareaPoa[]; revisiones: DetalleProyecto['revisiones']; mesCorte: number; onGuardado: () => void }> = ({ id, tareas, revisiones, mesCorte, onGuardado }) => {
  const [codigo, setCodigo] = useState(tareas[0].codigo);
  const [mes, setMes] = useState(mesCorte);
  const [valor, setValor] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [conUbicacion, setConUbicacion] = useState(false);
  const inputArchivo = useRef<HTMLInputElement>(null);

  const tarea = tareas.find((t) => t.codigo === codigo) ?? tareas[0];
  const registrado = tarea.ejecutado[mes - 1];
  const total = Math.round(suma(tarea.ejecutado));
  const pendiente = revisiones.find((r) => r.estado === 'pendiente' && r.tarea_codigo === tarea.codigo && r.mes === mes);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setAviso(null);
    try {
      const { estado } = await sigemApi.registrarAvance(id, tarea.codigo, mes, Number(valor));
      setValor('');
      const hecho = estado === 'pendiente' ? 'enviado a su director para que lo apruebe' : 'guardado';
      let resultado = { ok: true, texto: `Avance ${hecho}.` };
      if (archivo) {
        try {
          const ubicacion = conUbicacion ? await obtenerUbicacion() : null;
          await sigemApi.subirRespaldo(id, tarea.codigo, mes, await reducirFoto(archivo), ubicacion);
          setArchivo(null);
          if (inputArchivo.current) inputArchivo.current.value = '';
          resultado = {
            ok: true,
            texto: `Avance ${hecho}, con su respaldo.${conUbicacion && !ubicacion ? ' No se pudo obtener la ubicación.' : ''}`,
          };
        } catch (err) {
          resultado = { ok: false, texto: `El avance se guardó, pero el archivo no: ${errorMessage(err, 'no se pudo subir.')}` };
        }
      }
      setAviso(resultado);
      onGuardado();
    } catch (err) {
      setAviso({ ok: false, texto: errorMessage(err, 'No se pudo guardar el avance.') });
    } finally {
      setGuardando(false);
    }
  };

  const campo = 'mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal';
  return (
    <form onSubmit={guardar} className="no-print mt-3 rounded-xl border border-[#E1DED8] bg-white p-4">
      <h2 className="font-bold">Registrar avance</h2>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="flex-[1_1_18rem] text-sm font-semibold">
          Tarea
          <select value={codigo} onChange={(e) => { setCodigo(e.target.value); setAviso(null); }} className={campo}>
            {tareas.map((t) => <option key={t.codigo} value={t.codigo}>{t.grupo_nombre}: {t.nombre}</option>)}
          </select>
        </label>
        <label className="w-28 text-sm font-semibold">
          Mes
          <select value={mes} onChange={(e) => { setMes(Number(e.target.value)); setAviso(null); }} className={campo}>
            {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </label>
        <label className="w-40 text-sm font-semibold">
          Avance del mes (%)
          <input type="number" required min={0} max={100} step="any" value={valor} onChange={(e) => setValor(e.target.value)} className={campo} />
        </label>
        <BotonGuardar guardando={guardando} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="font-semibold">
          Foto o respaldo (opcional)
          <input ref={inputArchivo} type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => { setArchivo(e.target.files?.[0] ?? null); setAviso(null); }}
            className="mt-1 block max-w-full text-sm font-normal file:mr-3 file:rounded-md file:border file:border-[#CFCCC6] file:bg-white file:text-[#111] file:px-3 file:py-1.5 file:font-semibold" />
        </label>
        {archivo && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={conUbicacion} onChange={(e) => setConUbicacion(e.target.checked)} />
            Guardar también mi ubicación
          </label>
        )}
      </div>
      <p className="mt-2 text-sm text-[#6B6964]">
        En {MESES[mes - 1]} hay registrado {Math.round(registrado)} %. La tarea lleva {total} % en total. Lo que guarde reemplaza el valor de ese mes.
        {pendiente && ` Hay un envío de ${Math.round(pendiente.porcentaje)} % esperando aprobación.`}
      </p>
      {aviso && <p role="status" className={`mt-1 text-sm font-semibold ${aviso.ok ? 'text-[#138A3E]' : 'text-[#B3261E]'}`}>{aviso.texto}</p>}
    </form>
  );
};

export const ProyectoDetalle: React.FC<{ id: string; corte: string | null; onVolver: () => void }> = ({ id, corte, onVolver }) => {
  const [d, setD] = useState<DetalleProyecto | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'gantt' | 'fisica' | 'financiera'>('gantt');
  const [version, setVersion] = useState(0);
  const [prog, setProg] = useState<Programacion | null>(null);

  useEffect(() => {
    let vigente = true;
    sigemApi.programacion(id)
      .then((r) => { if (vigente) setProg(r); })
      .catch(() => { if (vigente) setProg(null); });
    return () => { vigente = false; };
  }, [id, version]);

  useEffect(() => {
    let vigente = true;
    sigemApi.proyecto(id, corte)
      .then((r) => { if (vigente) { setD(r); setError(''); } })
      .catch((e) => { if (vigente) setError(errorMessage(e, 'No se pudo cargar el proyecto.')); });
    return () => { vigente = false; };
  }, [id, corte, version]);
  useEffect(() => { window.scrollTo(0, 0); }, [id]);

  return (
    <div className="max-w-[94rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <button onClick={onVolver} className="no-print rounded-md border border-[#CFCCC6] bg-white px-3 py-1.5 text-sm font-semibold">‹ Volver</button>
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {!d && !error && <Cargando />}
      {d && (
        <>
          <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold leading-tight">{d.proyecto.nombre}</h1>
          <p className="mt-1 text-sm text-[#6B6964]">
            {d.proyecto.codigo_sigep} · {d.proyecto.responsable_cargo} · {d.proyecto.direccion} · Bs {fmtNum(d.proyecto.presupuesto_vigente)} vigente · corte al {d.corte_label}
          </p>

          <SemaforoProyecto key={`s-${id}`} d={d} />

          <ul className="mt-4 space-y-2">
            {d.motivos.map((m, i) => (
              <li key={i} className="flex items-center gap-3 rounded-md bg-white border-l-4 px-4 py-3 text-sm" style={{ borderLeftColor: ESTADO_COLOR[m.nivel] }}>
                <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: ESTADO_COLOR[m.nivel] }} />{m.texto}
              </li>
            ))}
          </ul>

          {d.puede_registrar && d.tareas.length > 0 && (
            <RegistrarAvance key={`${id}-${d.tareas.map((t) => t.codigo).join()}`} id={id} tareas={d.tareas} revisiones={d.revisiones} mesCorte={d.mes_corte} onGuardado={() => setVersion((v) => v + 1)} />
          )}

          <ListaRevisiones revisiones={d.revisiones} puedeAprobar={d.puede_aprobar} onCambio={() => setVersion((v) => v + 1)} />

          <Reprogramaciones key={`r-${id}`} id={id} tareas={d.tareas} mesCorte={d.mes_corte} lista={d.reprogramaciones}
            puedePedir={d.puede_registrar} puedeAprobar={d.puede_aprobar} onCambio={() => setVersion((v) => v + 1)} />

          {prog && <BarraProgramacion key={`p-${id}`} id={id} tareas={d.tareas} prog={prog} onCambio={() => setVersion((v) => v + 1)} />}

          <div role="tablist" className="mt-5 flex flex-wrap gap-2">
            {([['gantt', 'Cronograma (Gantt)'], ['fisica', 'Programación física SGP (P-2A)'], ['financiera', 'Programación financiera (Forma 5)']] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`rounded-md px-3.5 py-2 text-sm font-semibold border ${tab === k ? 'bg-[#111] text-white border-[#111]' : 'bg-white border-[#DAD7D1]'}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-[#6B6964]">
            El presupuesto vigente y el ejecutado del año vienen del POA. El reparto mes por mes y las tareas físicas son estimados y no sirven como informe oficial.
          </p>
          <div className="mt-3 overflow-x-auto bg-white rounded-xl border border-[#E1DED8]">
            {tab === 'gantt' && <Cronograma tareas={d.tareas} mes={d.mes_corte} base={prog?.linea_base ?? null} />}
            {tab === 'fisica' && <TablaP2A tareas={d.tareas} mes={d.mes_corte} />}
            {tab === 'financiera' && <TablaForma5 filas={d.forma5} />}
          </div>
          <ListaRespaldos respaldos={d.respaldos} tareas={d.tareas} puedeEliminar={d.puede_registrar} onCambio={() => setVersion((v) => v + 1)} />
        </>
      )}
    </div>
  );
};
