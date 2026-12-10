import React, { useEffect, useState } from 'react';
import { onActividad } from '../../services/sigem';

/** Animación para el lugar donde van a aparecer los datos. */
export const Cargando: React.FC<{ texto?: string }> = ({ texto = 'Cargando…' }) => (
  <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-[#6B6964]">
    <span aria-hidden="true" className="h-12 w-12 animate-spin rounded-full border-4 border-[#E1DED8] border-t-[#D9261C]" />
    <p className="text-sm font-semibold">{texto}</p>
  </div>
);

/** Barra arriba de la pantalla mientras el sistema espera una respuesta (al abrir o al guardar). */
export const BarraCarga: React.FC = () => {
  const [activo, setActivo] = useState(false);
  useEffect(() => onActividad(setActivo), []);
  return activo ? <div aria-hidden="true" className="barra-carga" /> : null;
};
