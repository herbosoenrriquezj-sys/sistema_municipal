import React from 'react';
import { DetalleProyecto, ESTADO_COLOR, Estado, TareaPoa, estadoDe, fmtNum, fmtPct } from '../../services/sigem';
import { CurvaS, EstadoTag, Punto, Ring } from './ui';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const hasta = (v: number[], mes: number) => Math.min(100, v.slice(0, mes).reduce((a, b) => a + b, 0));

const contar = (n: number) => `${n} ${n === 1 ? 'tarea' : 'tareas'}`;

/** Semáforo de lo ejecutado frente a lo programado hasta el corte. */
const semaforo = (ejecutado: number, programado: number): Estado => estadoDe(programado > 0 ? (ejecutado / programado) * 100 : null);

/** Agrupa las tareas por actividad, con su avance ponderado. */
const actividades = (tareas: TareaPoa[], mes: number) => {
  const grupos = new Map<string, TareaPoa[]>();
  tareas.forEach((t) => grupos.set(t.grupo_codigo, [...(grupos.get(t.grupo_codigo) ?? []), t]));
  return [...grupos.entries()].map(([codigo, lista]) => {
    const peso = lista.reduce((a, t) => a + t.ponderacion, 0) || 1;
    const prom = (f: (t: TareaPoa) => number) => lista.reduce((a, t) => a + f(t) * t.ponderacion, 0) / peso;
    const programado = prom((t) => hasta(t.programado, mes));
    const ejecutado = prom((t) => hasta(t.ejecutado, mes));
    return { codigo, nombre: lista[0].grupo_nombre, lista, programado, ejecutado, estado: semaforo(ejecutado, programado) };
  });
};

const Resumen: React.FC<{ titulo: string; estado: Estado; pct: number | null; valor: string; etiqueta: string; programado: string; ejecutado: string; children?: React.ReactNode }> =
  ({ titulo, estado, pct, valor, etiqueta, programado, ejecutado, children }) => (
    <div className="bg-white rounded-xl border border-[#E1DED8] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">{titulo}</h3>
        <EstadoTag estado={estado} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-4">
        <Ring pct={pct} color={ESTADO_COLOR[estado]} value={valor} label={etiqueta} className="w-36" />
        <dl className="text-sm space-y-2">
          <div><dt className="text-[#6B6964]">Programado a la fecha</dt><dd className="font-bold">{programado}</dd></div>
          <div><dt className="text-[#6B6964]">Ejecutado</dt><dd className="font-bold">{ejecutado}</dd></div>
        </dl>
      </div>
      {children}
    </div>
  );

export const SemaforoProyecto: React.FC<{ d: DetalleProyecto }> = ({ d }) => {
  const p = d.proyecto;
  const mes = d.mes_corte;
  const lista = actividades(d.tareas, mes);
  const pctFin = p.presupuesto_vigente ? (p.presupuesto_ejecutado / p.presupuesto_vigente) * 100 : null;
  const pctFis = p.tareas_programadas_gestion ? (p.tareas_ejecutadas / p.tareas_programadas_gestion) * 100 : null;

  const curvaFin = d.forma5.map((f) => ({
    periodo: f.mes, label: f.mes.split(' ')[0],
    programado: p.presupuesto_vigente ? (f.prog_acumulado / p.presupuesto_vigente) * 100 : 0,
    ejecutado: f.ejec_acumulado != null && p.presupuesto_vigente ? (f.ejec_acumulado / p.presupuesto_vigente) * 100 : null,
  }));
  const pesoTotal = d.tareas.reduce((a, t) => a + t.ponderacion, 0) || 1;
  const fisico = (v: 'programado' | 'ejecutado', m: number) => d.tareas.reduce((a, t) => a + hasta(t[v], m) * t.ponderacion, 0) / pesoTotal;
  const curvaFis = MESES.map((label, i) => ({
    periodo: label, label, programado: fisico('programado', i + 1), ejecutado: i < mes ? fisico('ejecutado', i + 1) : null,
  }));

  return (
    <section className="mt-4" aria-label="Semáforo del proyecto">
      <div className="grid gap-3 lg:grid-cols-2">
        <Resumen titulo="Avance financiero" estado={p.estado_fin} pct={pctFin} valor={pctFin == null ? '—' : fmtPct(pctFin)} etiqueta="del vigente"
          programado={`Bs ${fmtNum(p.fin_programado)}`} ejecutado={`Bs ${fmtNum(p.presupuesto_ejecutado)}`}>
          <div className="mt-2"><CurvaS data={curvaFin} /></div>
        </Resumen>
        <Resumen titulo="Avance físico" estado={p.estado_fis} pct={pctFis} valor={`${p.tareas_ejecutadas}/${p.tareas_programadas_gestion}`} etiqueta="tareas E / P"
          programado={contar(p.tareas_programadas_fecha)} ejecutado={contar(p.tareas_ejecutadas)}>
          {d.tareas.length > 0 && <div className="mt-2"><CurvaS data={curvaFis} /></div>}
        </Resumen>
      </div>

      {lista.length > 0 && (
        <>
          <h2 className="mt-5 text-lg sm:text-xl font-extrabold">Semáforo por actividad</h2>
          <p className="text-sm text-[#6B6964]">Verde: en ruta. Naranja: en riesgo. Rojo: crítico. Gris: todavía no tiene nada programado a la fecha.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 items-start">
            {lista.map((a) => (
              <div key={a.codigo} className="bg-white rounded-xl border border-[#E1DED8] border-t-4 p-4" style={{ borderTopColor: ESTADO_COLOR[a.estado] }}>
                <div className="flex items-center gap-3">
                  <Ring pct={a.ejecutado} color={ESTADO_COLOR[a.estado]} value={`${Math.round(a.ejecutado)}%`} label="avance" className="w-24 flex-shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-bold leading-snug">{a.nombre}</h3>
                    <EstadoTag estado={a.estado} />
                    <p className="text-sm text-[#6B6964]">A la fecha debía llevar {Math.round(a.programado)}%</p>
                  </div>
                </div>
                <ul className="mt-3 divide-y divide-[#EEECE7] text-sm">
                  {a.lista.map((t) => {
                    const ejec = hasta(t.ejecutado, mes);
                    return (
                      <li key={t.codigo} className="flex items-center gap-2 py-1.5">
                        <Punto estado={semaforo(ejec, hasta(t.programado, mes))} />
                        <span className="flex-1 leading-tight">{t.nombre}</span>
                        <span className="tabular-nums font-semibold">{Math.round(ejec)}%</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
};
