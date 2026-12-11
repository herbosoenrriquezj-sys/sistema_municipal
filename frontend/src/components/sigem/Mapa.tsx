import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Cargando } from './Carga';
import UbicarObras from './UbicarObras';
import { ESTADO_COLOR, ESTADO_LABEL, Estado, MapaResp, errorMessage, fmtBs, sigemApi } from '../../services/sigem';

const GRAVEDAD: Estado[] = ['critico', 'riesgo', 'ruta', 'sin_programacion'];
const AZUL = '#1D63C4';

/** Mapa de comunidades con sus proyectos y de las fotos de avance tomadas con ubicación. */
const MapaView: React.FC<{ onProyecto: (id: string) => void }> = ({ onProyecto }) => {
  const [d, setD] = useState<MapaResp | null>(null);
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);

  const cargar = () => sigemApi.mapa().then(setD).catch((e) => setError(errorMessage(e, 'No se pudo cargar el mapa.')));
  useEffect(() => { cargar(); }, []);

  useEffect(() => {
    if (!d || !caja.current || (!d.comunidades.length && !d.fotos.length)) return;
    const m = L.map(caja.current, { scrollWheelZoom: false });
    mapa.current = m;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© colaboradores de OpenStreetMap',
    }).addTo(m);
    const limite = d.limite.map((anillo) => L.polygon(anillo, {
      color: '#7A1F8F', weight: 3, fillColor: '#7A1F8F', fillOpacity: 0.05, interactive: false,
    }).addTo(m));
    // Texto plano, nunca HTML: los nombres vienen de la base de datos
    const etiqueta = (texto: string) => { const e = document.createElement('span'); e.textContent = texto; return e; };

    d.comunidades.forEach((c) => {
      const n = c.proyectos.length;
      const peor = GRAVEDAD.find((g) => c.proyectos.some((p) => p.estado === g));
      L.circleMarker([c.lat, c.lng], {
        radius: n ? 10 : 5, weight: 2, color: '#fff', fillOpacity: 0.95, fillColor: peor ? ESTADO_COLOR[peor] : '#55534F',
      })
        .bindTooltip(etiqueta(n ? `${c.nombre}: ${n} ${n === 1 ? 'proyecto' : 'proyectos'}` : c.nombre))
        .on('click', () => setElegida(c.nombre))
        .addTo(m);
    });
    d.fotos.forEach((f) => {
      L.circleMarker([f.lat, f.lng], { radius: 7, weight: 3, color: AZUL, fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip(etiqueta(`Foto: ${f.proyecto.slice(0, 60)}`))
        .on('click', () => onProyecto(f.project_id))
        .addTo(m);
    });
    const puntos = [...d.comunidades, ...d.fotos].map((p) => [p.lat, p.lng] as [number, number]);
    const vista = L.latLngBounds(puntos);
    limite.forEach((l) => vista.extend(l.getBounds()));
    m.fitBounds(vista, { padding: [20, 20] });
    return () => { m.remove(); mapa.current = null; };
  }, [d]);

  const ir = (nombre: string) => {
    setElegida(nombre);
    const c = d?.comunidades.find((x) => x.nombre === nombre);
    // Sin animación: si se abre un proyecto a mitad del acercamiento, Leaflet da error
    if (c) mapa.current?.setView([c.lat, c.lng], 14, { animate: false });
  };
  const comunidad = d?.comunidades.find((c) => c.nombre === elegida);
  const conProyectos = d?.comunidades.filter((c) => c.proyectos.length).sort((a, b) => b.proyectos.length - a.proyectos.length) ?? [];
  const hayMapa = !!d && (d.comunidades.length > 0 || d.fotos.length > 0);

  return (
    <div className="max-w-[81rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Mapa del municipio</h1>
      {error && <p role="alert" className="mt-3 font-medium text-[#B3261E]">{error}</p>}
      {!d && !error && <Cargando texto="Cargando mapa…" />}
      {d && !hayMapa && <p className="mt-4 bg-white rounded-xl border border-[#E1DED8] p-6">Este municipio todavía no tiene ubicaciones cargadas.</p>}
      {d && hayMapa && (
        <>
          <p className="mt-1 text-sm sm:text-base text-[#6B6964]">
            {d.comunidades.length} comunidades · {d.ubicados} de {d.total_proyectos} proyectos ubicados. Toque un punto para ver sus obras.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {GRAVEDAD.slice(0, 3).map((g) => (
              <span key={g} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: ESTADO_COLOR[g] }} />{ESTADO_LABEL[g]}</span>
            ))}
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#55534F]" />Sin proyectos ubicados</span>
            {d.limite.length > 0 && <span className="flex items-center gap-1.5"><span className="w-4 border-t-[3px] border-[#7A1F8F]" />Límite del municipio</span>}
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-white border-[3px]" style={{ borderColor: AZUL }} />Foto de avance</span>
          </div>
          <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_22rem] items-start">
            <div ref={caja} className="relative z-0 h-[60vh] min-h-[20rem] rounded-xl border border-[#E1DED8] overflow-hidden" aria-label="Mapa de comunidades" />
            <div className="bg-white rounded-xl border border-[#E1DED8] p-4 lg:max-h-[60vh] lg:overflow-y-auto">
              <label className="block text-sm font-semibold">
                Comunidad
                <select value={elegida} onChange={(e) => ir(e.target.value)} className="mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal">
                  <option value="">Elija una comunidad…</option>
                  {[...d.comunidades].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((c) => (
                    <option key={c.nombre} value={c.nombre}>{c.nombre}{c.proyectos.length ? ` (${c.proyectos.length})` : ''}</option>
                  ))}
                </select>
              </label>
              {comunidad ? (
                <>
                  <ul className="mt-3 space-y-2">
                    {comunidad.proyectos.map((p) => (
                      <li key={p.id}>
                        <button onClick={() => onProyecto(p.id)} className="w-full text-left rounded-lg border border-[#E1DED8] border-l-4 p-2.5 hover:bg-[#F5F3EF]" style={{ borderLeftColor: ESTADO_COLOR[p.estado] }}>
                          <span className="block text-sm font-bold leading-snug">{p.nombre}</span>
                          <span className="block text-sm text-[#6B6964]">{fmtBs(p.vigente)} · {ESTADO_LABEL[p.estado]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!comunidad.proyectos.length && <p className="mt-3 text-sm text-[#6B6964]">Todavía no hay proyectos en esta comunidad.</p>}
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${comunidad.lat},${comunidad.lng}`} target="_blank" rel="noopener noreferrer"
                    className="mt-3 inline-block text-sm font-bold underline">Cómo llegar (Google Maps)</a>
                </>
              ) : (
                <>
                  <p className="mt-4 text-sm font-bold">Comunidades con proyectos</p>
                  <ul className="mt-1 divide-y divide-[#EEECE7]">
                    {conProyectos.map((c) => (
                      <li key={c.nombre}>
                        <button onClick={() => ir(c.nombre)} className="w-full flex justify-between py-2 text-sm hover:underline">
                          <span>{c.nombre}</span><span className="font-bold">{c.proyectos.length}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
          {d.obras.length > 0 && <UbicarObras d={d} onCambio={cargar} />}
        </>
      )}
    </div>
  );
};

export default MapaView;
