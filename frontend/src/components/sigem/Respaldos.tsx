import React, { useEffect, useState } from 'react';
import { Respaldo, TareaPoa, errorMessage, sigemApi } from '../../services/sigem';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const LADO_MAXIMO = 1600;

/** Achica las fotos antes de subirlas (una foto de celular pesa varios MB). Los PDF van tal cual. */
export const reducirFoto = async (archivo: File): Promise<File> => {
  if (!archivo.type.startsWith('image/')) return archivo;
  try {
    const img = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    const ctx = lienzo.getContext('2d');
    if (!ctx) return archivo;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.8));
    if (!blob || blob.size >= archivo.size) return archivo;
    return new File([blob], archivo.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return archivo;
  }
};

/** Devuelve null si el usuario no da permiso o el equipo no puede ubicarse. */
export const obtenerUbicacion = (): Promise<{ latitud: number; longitud: number } | null> =>
  new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ latitud: p.coords.latitude, longitud: p.coords.longitude }),
      () => ok(null),
      { timeout: 10000 },
    );
  });

export const ListaRespaldos: React.FC<{ respaldos: Respaldo[]; tareas: TareaPoa[]; puedeEliminar: boolean; onCambio: () => void }> = ({ respaldos, tareas, puedeEliminar, onCambio }) => {
  const [foto, setFoto] = useState<{ url: string; nombre: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  const abrir = async (r: Respaldo) => {
    setError('');
    try {
      const url = URL.createObjectURL(await sigemApi.respaldo(r.id));
      if (r.tipo.startsWith('image/')) {
        setFoto({ url, nombre: r.nombre });
      } else {
        const a = document.createElement('a');
        a.href = url; a.download = r.nombre; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (e) {
      setError(errorMessage(e, 'No se pudo abrir el archivo.'));
    }
  };

  const eliminar = async (r: Respaldo) => {
    if (!window.confirm(`¿Eliminar el archivo "${r.nombre}"?`)) return;
    setError('');
    try {
      await sigemApi.eliminarRespaldo(r.id);
      onCambio();
    } catch (e) {
      setError(errorMessage(e, 'No se pudo eliminar el archivo.'));
    }
  };

  const boton = 'rounded-md border border-[#CFCCC6] bg-white px-3 py-1.5 text-sm font-semibold';
  return (
    <section className="mt-5">
      <h2 className="font-bold">Fotos y respaldos ({respaldos.length})</h2>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-[#B3261E]">{error}</p>}
      {!respaldos.length && <p className="mt-1 text-sm text-[#6B6964]">Todavía no hay archivos adjuntos en este proyecto.</p>}
      <ul className="mt-2 space-y-2">
        {respaldos.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E1DED8] bg-white px-4 py-3 text-sm">
            <div className="flex-[1_1_16rem] min-w-0">
              <p className="font-semibold break-words">{tareas.find((t) => t.codigo === r.tarea_codigo)?.nombre ?? r.tarea_codigo} · {MESES[r.mes - 1]}</p>
              <p className="text-[#6B6964] break-words">
                {r.nombre} · subido por {r.subido_por} el {new Date(r.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                {r.latitud != null && r.longitud != null && (
                  <> · <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.latitud},${r.longitud}`}>Ver ubicación</a></>
                )}
              </p>
            </div>
            <button onClick={() => abrir(r)} className={boton}>{r.tipo === 'application/pdf' ? 'Descargar PDF' : 'Ver foto'}</button>
            {puedeEliminar && <button onClick={() => eliminar(r)} className={`no-print ${boton} text-[#B3261E]`}>Eliminar</button>}
          </li>
        ))}
      </ul>
      {foto && (
        <div role="dialog" aria-modal="true" aria-label={foto.nombre} onClick={() => setFoto(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-4">
          <img src={foto.url} alt={foto.nombre} className="max-h-[80vh] max-w-full rounded-lg" />
          <button autoFocus className={`${boton} text-[#111]`}>Cerrar</button>
        </div>
      )}
    </section>
  );
};
