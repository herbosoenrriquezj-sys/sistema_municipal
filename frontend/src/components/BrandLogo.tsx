import React from 'react';
import logoImg from '../Images/Logo.png';

interface BrandLogoProps {
  variant?: 'icon' | 'sidebar' | 'navbar' | 'report';
  className?: string;
}

/**
 * Renderiza el logotipo oficial de SGP Municipal (frontend/src/Images/Logo.png)
 * ajustando recorte y proporción según el contexto del menú o reporte.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'sidebar',
  className = '',
}) => {
  if (variant === 'icon') {
    return (
      <div
        className={`brand-logo-surface w-10 h-10 rounded-xl bg-white overflow-hidden shadow-md border border-slate-200/80 flex-shrink-0 ${className}`}
      >
        <img
          src={logoImg}
          alt="SGP Municipal"
          style={{
            width: '90px',
            height: '60px',
            maxWidth: 'none',
            marginLeft: '-3px',
            marginTop: '-10px',
          }}
        />
      </div>
    );
  }

  if (variant === 'navbar') {
    return (
      <div
        className={`brand-logo-surface w-[104px] h-[48px] sm:w-[114px] sm:h-[52px] rounded-lg bg-white overflow-hidden flex-shrink-0 ${className}`}
      >
        <img
          src={logoImg}
          alt="Sistema de Gerencia de Proyectos Municipal SGP"
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  if (variant === 'report') {
    return (
      <div
        className={`brand-logo-surface w-[168px] h-[78px] rounded-xl bg-white overflow-hidden mx-auto ${className}`}
      >
        <img
          src={logoImg}
          alt="Sistema de Gerencia de Proyectos Municipal SGP"
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  // variant === 'sidebar'
  return (
    <div
      className={`brand-logo-surface w-[118px] h-[54px] rounded-xl bg-white overflow-hidden shadow-sm border border-slate-200/80 flex-shrink-0 ${className}`}
    >
      <img
        src={logoImg}
        alt="Sistema de Gerencia de Proyectos Municipal SGP"
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
};
