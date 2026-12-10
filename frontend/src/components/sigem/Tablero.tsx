import React, { useMemo, useState } from 'react';
import {
  Dashboard, ESTADO_COLOR, ESTADO_LABEL, Estado, Grupo, fmtBs, fmtNum, fmtPct,
} from '../../services/sigem';
import { CountUp, CurvaS, EstadoTag, Punto, Ring } from './ui';

export type Dimension = 'apertura' | 'direccion' | 'responsable';
export interface FiltroTarjeta { dim: Dimension; clave: string }

const TABS: { id: Dimension; label: string; titulo: string }[] = [
  { id: 'apertura', label: 'Apertura programática', titulo: 'Seguimiento por apertura programática' },
  { id: 'direccion', label: 'Dirección', titulo: 'Seguimiento por dirección' },
  { id: 'responsable', label: 'Responsable', titulo: 'Seguimiento por responsable' },
];

interface Props {
  data: Dashboard;
  dim: Dimension;
  onDim: (d: Dimension) => void;
  filtro: FiltroTarjeta | null;
  onFiltro: (f: FiltroTarjeta | null) => void;
  modoReunion: boolean;
  onProyecto: (id: string) => void;
}

const Bloque: React.FC<{ titulo: string; valor: React.ReactNode; l1: string; l2?: string; derecha?: boolean; color?: string }> = ({
  titulo, valor, l1, l2, derecha, color,
}) => (
  <div className={`min-w-0 ${derecha ? 'sm:text-right' : ''}`}>
    <div className={`flex items-center gap-1.5 text-sm font-semibold text-[#111] ${derecha ? 'sm:justify-end' : ''}`}>
      <span className="inline-block w-2.5 h-2.5" style={{ background: color || '#9B9893' }} /> {titulo}
    </div>
    <div className="text-lg sm:text-xl lg:text-2xl font-extrabold text-[#111] leading-tight mt-0.5 whitespace-nowrap">{valor}</div>
    <div className="text-sm text-[#6B6964]">{l1}</div>
    {l2 && <div className="text-sm text-[#6B6964]">{l2}</div>}
  </div>
);

const TarjetaAvance: React.FC<{
  titulo: string; pct: number | null; centro: string; centroLabel: string; estado: Estado;
  izq: React.ReactNode; der: React.ReactNode; curva: React.ReactNode; delta?: React.ReactNode; retraso?: number;
}> = ({ titulo, pct, centro, centroLabel, estado, izq, der, curva, delta, retraso = 0 }) => (
  <section className="sigem-rise bg-white rounded-xl border border-[#E1DED8] p-4 sm:p-5" style={{ animationDelay: `${retraso}ms` }}>
    <h2 className="text-base font-bold text-[#111]">{titulo}</h2>
    <div className="mt-3 grid grid-cols-2 sm:grid-cols-[1fr_auto_1fr] items-center gap-x-4 gap-y-3">
      <div className="order-2 sm:order-1">{izq}</div>
      <Ring pct={pct} color={ESTADO_COLOR[estado]} value={centro} label={centroLabel}
        className="order-1 sm:order-2 col-span-2 sm:col-span-1 w-40 sm:w-44 lg:w-52 mx-auto" />
      <div className="order-3 flex flex-col sm:items-end">{der}<div className="mt-1.5"><EstadoTag estado={estado} /></div>{delta}</div>
    </div>
    <div className="mt-3">{curva}</div>
  </section>
);

const TarjetaGrupo: React.FC<{ g: Grupo; activo: boolean; onClick: () => void; retraso: number }> = ({ g, activo, onClick, retraso }) => (
  <button
    onClick={onClick} aria-pressed={activo} style={{ animationDelay: `${retraso}ms` }}
    className={`sigem-rise text-left bg-white rounded-xl border-2 p-4 transition-colors hover:border-[#111] ${activo ? 'border-[#111]' : 'border-[#E1DED8]'}`}
  >
    <h3 className="font-bold text-[#111] leading-snug">{g.titulo}</h3>
    <p className="text-sm text-[#6B6964]">{g.tipo} · {g.n} {g.n === 1 ? 'ítem' : 'ítems'} · {fmtBs(g.vigente)}</p>
    <div className="mt-3 grid grid-cols-2 gap-3 max-w-sm mx-auto">
      <Ring pct={g.fin_indice} color={ESTADO_COLOR[g.fin_estado]} value={fmtPct(g.fin_indice ?? 0)} label="financiero" />
      <Ring
        pct={g.tareas_programadas ? (g.tareas_ejecutadas / g.tareas_programadas) * 100 : null}
        color={ESTADO_COLOR[g.fis_estado]} value={`${g.tareas_ejecutadas}/${g.tareas_programadas}`} label="tareas E/P"
      />
    </div>
  </button>
);

const Delta: React.FC<{ valor: number | null; unidad: string; ref_: string }> = ({ valor, unidad, ref_ }) => {
  if (valor == null) return null;
  const igual = Math.abs(valor) < 0.05;
  const sube = valor > 0;
  const txt = `${sube ? '+' : ''}${valor.toFixed(unidad === 'pts' ? 1 : 0).replace('.', ',')} ${unidad}`;
  return (
    <span className="mt-1 text-xs font-semibold" style={{ color: igual ? '#6B6964' : sube ? '#138A3E' : '#D9261C' }}
      title={`Variación respecto a ${ref_}`}>
      {igual ? '■' : sube ? '▲' : '▼'} {txt} <span className="font-normal text-[#6B6964]">vs {ref_}</span>
    </span>
  );
};

const descargar = (nombre: string, contenido: string, tipo: string) => {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  URL.revokeObjectURL(url);
};

export const Tablero: React.FC<Props> = ({ data, dim, onDim, filtro, onFiltro, modoReunion, onProyecto }) => {
  const { resumen: r } = data;
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<'todos' | Estado>('todos');

  const filas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return data.proyectos.filter(
      (p) => (estado === 'todos' || p.estado_fin === estado)
        && (!q || p.nombre.toLowerCase().includes(q) || p.codigo_sigep.toLowerCase().includes(q)),
    );
  }, [data.proyectos, busqueda, estado]);

  const tab = TABS.find((t) => t.id === dim)!;

  const exportarExcel = () => {
    const esc = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const cab = ['Código SIGEP', 'Proyecto o actividad', 'Apertura programática', 'Dirección', 'Responsable', 'Vigente (Bs)', 'Ejecutado (Bs)', '% financiero', 'Estado', 'Tareas ejecutadas', 'Tareas programadas a la fecha'];
    const filasCsv = filas.map((p) => [p.codigo_sigep, p.nombre, p.apertura_programatica, p.direccion, p.responsable_cargo,
      p.presupuesto_vigente, p.presupuesto_ejecutado, p.fin_indice, ESTADO_LABEL[p.estado_fin], p.tareas_ejecutadas, p.tareas_programadas_fecha]);
    const csv = '\uFEFFsep=;\n' + [cab, ...filasCsv].map((f) => f.map(esc).join(';')).join('\n');
    descargar(`SIGEM_proyectos_${data.corte}.csv`, csv, 'text/csv;charset=utf-8');
  };

  return (
    <div className="max-w-[94rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold text-[#111] leading-tight">
        {filtro ? filtro.clave : data.usuario.etiqueta}: {fmtPct(r.fin.ejecutado_pct_vigente)} de ejecución financiera y{' '}
        {fmtNum(r.fisico.ejecutadas)} de {fmtNum(r.fisico.programadas_fecha)} tareas realizadas
      </h1>
      <div className="no-print sm:float-right sm:ml-3 mt-2 sm:mt-1 flex flex-wrap gap-2">
        <button onClick={() => window.print()} className="rounded-md border border-[#CFCCC6] bg-white hover:border-[#111] px-3 py-1.5 text-sm font-semibold">Exportar PDF</button>
        <button onClick={exportarExcel} className="rounded-md border border-[#CFCCC6] bg-white hover:border-[#111] px-3 py-1.5 text-sm font-semibold">Exportar Excel</button>
      </div>
      <p className="mt-1 text-sm sm:text-base text-[#6B6964]">
        Corte al {data.corte_label} · {r.n_proyectos} proyectos y actividades · vigente {fmtBs(r.vigente)}
      </p>

      {filtro && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border-2 border-[#F5B82E] bg-[#FFF7E0] px-3 py-2 text-sm text-[#111]">
          <span>Mostrando solo <strong>{filtro.clave}</strong> (no es el total de {data.usuario.etiqueta}).</span>
          <button onClick={() => onFiltro(null)}
            className="ml-auto rounded-md bg-[#111] hover:bg-black text-white font-bold px-3 py-1.5">✕ Quitar filtro</button>
        </div>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <TarjetaAvance
          titulo="Avance financiero" pct={r.fin.ejecutado_pct_vigente} estado={r.fin.estado}
          centro={fmtPct(r.fin.ejecutado_pct_vigente)} centroLabel="del vigente"
          izq={<Bloque titulo="Programado" valor={<CountUp value={r.fin.programado} format={fmtBs} />}
            l1={`${fmtPct(r.fin.programado_pct_vigente)} del vigente`} l2={`Vigente ${fmtBs(r.vigente)}`} />}
          der={<Bloque derecha color={ESTADO_COLOR[r.fin.estado]} titulo="Ejecutado" valor={<CountUp value={r.fin.ejecutado} format={fmtBs} />}
            l1={`${fmtPct(r.fin.ejecutado_pct_vigente)} del vigente`} l2={`Índice ${fmtPct(r.fin.indice)}`} />}
          curva={<CurvaS data={data.curva_fin} />}
          delta={data.anterior && <Delta ref_={data.anterior.corte_label}
            valor={r.fin.ejecutado_pct_vigente != null && data.anterior.fin_ejecutado_pct_vigente != null ? r.fin.ejecutado_pct_vigente - data.anterior.fin_ejecutado_pct_vigente : null} unidad="pts" />}
        />
        <TarjetaAvance
          titulo="Avance físico (SGP)" pct={r.fisico.indice} estado={r.fisico.estado}
          centro={`${fmtNum(r.fisico.ejecutadas)}/${fmtNum(r.fisico.programadas_fecha)}`} centroLabel="tareas E / P"
          izq={<Bloque titulo="Programado" valor={`${fmtNum(r.fisico.programadas_fecha)} tareas`}
            l1="programadas a la fecha" l2={`de ${fmtNum(r.fisico.programadas_gestion)} en la gestión · Avance prog. ${fmtPct(r.fisico.programado_pct_gestion)}`} />}
          der={<Bloque derecha color={ESTADO_COLOR[r.fisico.estado]} titulo="Ejecutado" valor={`${fmtNum(r.fisico.ejecutadas)} tareas`}
            l1="realizadas" l2={`Índice ${fmtPct(r.fisico.indice)}`} />}
          curva={<CurvaS data={data.curva_fisico} />} retraso={120}
          delta={data.anterior && <Delta ref_={data.anterior.corte_label} valor={r.fisico.ejecutadas - data.anterior.fisico_ejecutadas} unidad="tareas" />}
        />
      </div>

      <h2 className="mt-8 text-xl font-extrabold text-[#111]">{tab.titulo}</h2>
      <div role="tablist" className="mt-3 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id} role="tab" aria-selected={dim === t.id} onClick={() => onDim(t.id)}
            className={`rounded-md px-3.5 py-2 text-sm font-semibold border ${
              dim === t.id ? 'bg-[#111] text-white border-[#111]' : 'bg-white text-[#111] border-[#DAD7D1] hover:border-[#111]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-[#6B6964]">Toque una tarjeta para filtrar todo el tablero{modoReunion ? '.' : ' y la tabla.'}</p>

      <div className={`mt-3 grid gap-4 ${modoReunion ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2 2xl:grid-cols-3'}`}>
        {data.grupos[dim].map((g, i) => {
          const activo = filtro?.dim === dim && filtro.clave === g.clave;
          return <TarjetaGrupo key={g.clave} g={g} activo={activo} retraso={Math.min(i, 10) * 50} onClick={() => onFiltro(activo ? null : { dim, clave: g.clave })} />;
        })}
        {data.grupos[dim].length === 0 && <p className="text-[#6B6964]">No hay datos para mostrar en este alcance.</p>}
      </div>

      {!modoReunion && (
        <section className="mt-10">
          <h2 className="text-xl font-extrabold text-[#111]">Proyectos y actividades</h2>
          <div className="mt-3 flex flex-col sm:flex-row gap-3">
            <input
              type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o código" aria-label="Buscar por nombre o código"
              className="flex-1 rounded-md border border-[#CFCCC6] bg-white px-3 py-2.5 focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30"
            />
            <select
              value={estado} onChange={(e) => setEstado(e.target.value as 'todos' | Estado)} aria-label="Filtrar por estado"
              className="rounded-md border border-[#CFCCC6] bg-white px-3 py-2.5 focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30"
            >
              <option value="todos">Todos los estados</option>
              <option value="critico">Crítico (rojo)</option>
              <option value="riesgo">En riesgo (amarillo)</option>
              <option value="ruta">En ruta (verde)</option>
              <option value="sin_programacion">Sin programación a la fecha</option>
            </select>
          </div>

          <div className="mt-3 overflow-x-auto bg-white rounded-xl border border-[#E1DED8]">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-left text-[#111] border-b border-[#E1DED8]">
                  <th className="px-3 py-3 font-bold">Código / apertura</th>
                  <th className="px-3 py-3 font-bold">Proyecto o actividad</th>
                  <th className="px-3 py-3 font-bold">Responsable</th>
                  <th className="px-3 py-3 font-bold text-right">Vigente</th>
                  <th className="px-3 py-3 font-bold text-right">Ejecutado</th>
                  <th className="px-3 py-3 font-bold">% fin.</th>
                  <th className="px-3 py-3 font-bold text-right">Tareas</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((p) => (
                  <tr key={p.id} onClick={() => onProyecto(p.id)} className="border-b border-[#EEECE7] align-top cursor-pointer hover:bg-[#F5F3EF]">
                    <td className="px-3 py-3 text-[#55534F] whitespace-nowrap">
                      {p.codigo_sigep}
                      <div><span className="inline-block mt-1 rounded bg-[#ECE9E3] px-1.5 py-0.5 text-[0.7rem] font-semibold text-[#55534F]">SIGEP</span></div>
                    </td>
                    <td className="px-3 py-3 font-medium text-[#111] max-w-xs">
                      <button className="text-left underline-offset-2 hover:underline">{p.nombre}</button>
                    </td>
                    <td className="px-3 py-3 text-[#111]">
                      {p.responsable_cargo}
                      <div className="text-[#8A8882]">{p.direccion}</div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtNum(p.presupuesto_vigente)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtNum(p.presupuesto_ejecutado)}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 tabular-nums"><Punto estado={p.estado_fin} />{p.fin_indice == null ? ESTADO_LABEL.sin_programacion : fmtPct(p.fin_indice)}</span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{p.tareas_ejecutadas}/{p.tareas_programadas_fecha}</td>
                  </tr>
                ))}
                {filas.length === 0 && (
                  <tr><td colSpan={7} className="px-3 py-8 text-center text-[#6B6964]">Ningún proyecto coincide con la búsqueda o el estado elegido.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-[#6B6964]">{filas.length} de {data.proyectos.length} ítems</p>
        </section>
      )}
    </div>
  );
};
