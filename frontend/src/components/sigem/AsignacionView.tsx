import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AsignacionResp, Rol, UsuarioAdmin, errorMessage, fmtNum, sigemApi } from '../../services/sigem';

const ROLES: { value: Rol; label: string }[] = [
  { value: 'admin', label: 'Administrador' },
  { value: 'alcalde', label: 'Alcalde' },
  { value: 'secretario', label: 'Secretario' },
  { value: 'director', label: 'Director' },
  { value: 'tecnico', label: 'Operativo (responsable)' },
];
const rolLabel = (r: Rol) => ROLES.find((x) => x.value === r)?.label ?? r;

const campo = 'w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30';

interface Form { id?: string; username: string; full_name: string; role: Rol; direccion: string; cargo: string; password: string; is_active: boolean }
const VACIO: Form = { username: '', full_name: '', role: 'tecnico', direccion: '', cargo: '', password: '', is_active: true };

const UsuarioDialog: React.FC<{ inicial: Form; direcciones: string[]; onClose: () => void; onSaved: () => void }> = ({ inicial, direcciones, onClose, onSaved }) => {
  const [f, setF] = useState<Form>(inicial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const editando = !!f.id;
  const requiereDireccion = f.role === 'director' || f.role === 'tecnico';

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const base = {
        full_name: f.full_name, role: f.role, cargo: f.cargo || null,
        direccion: requiereDireccion ? f.direccion : null,
      };
      if (editando) {
        await sigemApi.actualizarUsuario(f.id!, { ...base, is_active: f.is_active, ...(f.password ? { password: f.password } : {}) });
      } else {
        await sigemApi.crearUsuario({ ...base, username: f.username, password: f.password });
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <form onSubmit={guardar} className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-xl p-5 space-y-3">
        <h2 className="text-xl font-extrabold">{editando ? 'Editar usuario' : 'Nuevo usuario'}</h2>
        <label className="block text-sm text-[#55534F]">Usuario
          <input className={`${campo} mt-1`} value={f.username} disabled={editando} required
            onChange={(e) => setF({ ...f, username: e.target.value })} />
        </label>
        <label className="block text-sm text-[#55534F]">Nombre completo
          <input className={`${campo} mt-1`} value={f.full_name} required onChange={(e) => setF({ ...f, full_name: e.target.value })} />
        </label>
        <label className="block text-sm text-[#55534F]">Rol
          <select className={`${campo} mt-1`} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Rol })}>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
        {requiereDireccion && (
          <label className="block text-sm text-[#55534F]">Dirección
            <input className={`${campo} mt-1`} list="sigem-direcciones" value={f.direccion} required
              placeholder="Ej. Obras Públicas" onChange={(e) => setF({ ...f, direccion: e.target.value })} />
            <datalist id="sigem-direcciones">{direcciones.map((d) => <option key={d} value={d} />)}</datalist>
          </label>
        )}
        <label className="block text-sm text-[#55534F]">Cargo (nombre del responsable en el tablero)
          <input className={`${campo} mt-1`} value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} />
        </label>
        <label className="block text-sm text-[#55534F]">{editando ? 'Nueva contraseña (dejar vacío para no cambiar)' : 'Contraseña personal'}
          <input className={`${campo} mt-1`} type="password" minLength={6} required={!editando} autoComplete="new-password"
            value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </label>
        {editando && (
          <label className="flex items-center gap-2 text-sm text-[#111]">
            <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Usuario activo
          </label>
        )}
        {error && <p role="alert" className="text-sm font-medium text-[#B3261E]">{error}</p>}
        <div className="flex gap-2 justify-end pt-1">
          <button type="button" onClick={onClose} className="rounded-md border border-[#CFCCC6] px-4 py-2 text-sm font-semibold">Cancelar</button>
          <button type="submit" disabled={saving} className="rounded-md bg-[#111] text-white px-4 py-2 text-sm font-bold disabled:opacity-60">
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  );
};

const ImportarExcel: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [ok, setOk] = useState('');
  const [errores, setErrores] = useState<string[]>([]);

  const enviar = async () => {
    if (!archivo) return;
    setCargando(true); setOk(''); setErrores([]);
    try {
      const r = await sigemApi.importar(archivo);
      setOk(`Listo: ${r.creados} proyectos nuevos y ${r.actualizados} actualizados (${r.total} en total).`);
      setArchivo(null);
      onDone();
    } catch (e: any) {
      const d = e?.response?.data?.detail;
      if (d && Array.isArray(d.errores)) setErrores(d.errores);
      else setErrores([errorMessage(e, 'No se pudo importar el archivo.')]);
    } finally {
      setCargando(false);
    }
  };

  return (
    <section className="mt-4 bg-white rounded-xl border border-[#E1DED8] p-4 sm:p-6 max-w-3xl">
      <h2 className="text-lg font-extrabold">Cargar proyectos y avance mensual</h2>
      <ol className="mt-2 list-decimal pl-5 text-sm text-[#55534F] space-y-1">
        <li>Descargue la plantilla y llénela (una fila por proyecto y por mes; vea la hoja Instrucciones).</li>
        <li>Cree antes los usuarios responsables en la pestaña "Usuarios y roles".</li>
        <li>Suba el archivo. Si algo falla, no se guarda nada y se indican las filas con error.</li>
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={() => sigemApi.descargarPlantilla().catch((e) => setErrores([errorMessage(e)]))}
          className="rounded-md border border-[#111] px-4 py-2 text-sm font-bold hover:bg-[#F5F3EF]">Descargar plantilla</button>
        <input type="file" accept=".xlsx" onChange={(e) => { setArchivo(e.target.files?.[0] ?? null); setOk(''); setErrores([]); }}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#EFEDE8] file:px-3 file:py-2 file:font-semibold" />
        <button disabled={!archivo || cargando} onClick={enviar}
          className="rounded-md bg-[#111] text-white px-4 py-2 text-sm font-bold disabled:opacity-50">{cargando ? 'Importando…' : 'Importar'}</button>
      </div>
      {ok && <p role="status" className="mt-4 text-sm font-semibold text-[#138A3E]">{ok}</p>}
      {errores.length > 0 && (
        <ul role="alert" className="mt-4 list-disc pl-5 text-sm text-[#B3261E] space-y-0.5 max-h-60 overflow-y-auto">
          {errores.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      )}
    </section>
  );
};

export const AsignacionView: React.FC = () => {
  const [seccion, setSeccion] = useState<'usuarios' | 'responsables' | 'importar'>('usuarios');
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [asig, setAsig] = useState<AsignacionResp | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [dialogo, setDialogo] = useState<Form | null>(null);
  const [busca, setBusca] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [u, a] = await Promise.all([sigemApi.usuarios(), sigemApi.asignacion()]);
      setUsuarios(u);
      setAsig(a);
      setError('');
    } catch (e) {
      setError(errorMessage(e, 'No se pudo cargar la información.'));
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const proyectos = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (asig?.proyectos ?? []).filter((p) => !q || p.nombre.toLowerCase().includes(q) || p.codigo_sigep.toLowerCase().includes(q));
  }, [asig, busca]);

  const cambiar = async (projectId: string, userId: string) => {
    try {
      await sigemApi.asignarResponsable(projectId, userId);
      setAviso('Responsable actualizado.');
      await cargar();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="max-w-[81rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">Asignación</h1>
      <p className="mt-1 text-sm sm:text-base text-[#6B6964]">Usuarios, roles, contraseñas personales y responsables de cada proyecto.</p>

      <div className="mt-4 flex gap-2">
        {([['usuarios', 'Usuarios y roles'], ['responsables', 'Responsables de proyectos'], ['importar', 'Importar desde Excel']] as const).map(([id, label]) => (
          <button key={id} onClick={() => { setSeccion(id); setAviso(''); }}
            className={`rounded-md px-3.5 py-2 text-sm font-semibold border ${seccion === id ? 'bg-[#111] text-white border-[#111]' : 'bg-white border-[#DAD7D1]'}`}>
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-3 text-sm font-medium text-[#B3261E]">{error}</p>}
      {aviso && <p role="status" className="mt-3 text-sm font-medium text-[#138A3E]">{aviso}</p>}

      {seccion === 'importar' && <ImportarExcel onDone={cargar} />}

      {seccion === 'usuarios' && (
        <section className="mt-4">
          <button onClick={() => setDialogo(VACIO)} className="rounded-md bg-[#111] text-white px-4 py-2 text-sm font-bold">Nuevo usuario</button>
          <div className="mt-3 overflow-x-auto bg-white rounded-xl border border-[#E1DED8]">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left border-b border-[#E1DED8]">
                  {['Usuario', 'Nombre', 'Rol', 'Dirección', 'Proyectos', 'Estado', ''].map((h) => <th key={h} className="px-3 py-3 font-bold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id} className="border-b border-[#EEECE7]">
                    <td className="px-3 py-2.5 font-mono text-[0.8rem]">{u.username}</td>
                    <td className="px-3 py-2.5">{u.full_name}</td>
                    <td className="px-3 py-2.5">{rolLabel(u.role)}</td>
                    <td className="px-3 py-2.5 text-[#55534F]">{u.direccion ?? '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums">{u.n_proyectos}</td>
                    <td className="px-3 py-2.5">{u.is_active ? 'Activo' : <span className="text-[#B3261E] font-semibold">Inactivo</span>}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button className="underline font-semibold" onClick={() => setDialogo({
                        id: u.id, username: u.username ?? '', full_name: u.full_name, role: u.role,
                        direccion: u.direccion ?? '', cargo: u.cargo ?? '', password: '', is_active: u.is_active,
                      })}>Editar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {seccion === 'responsables' && asig && (
        <section className="mt-4">
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre o código"
            aria-label="Buscar proyecto" className={`${campo} max-w-md`} />
          <div className="mt-3 overflow-x-auto bg-white rounded-xl border border-[#E1DED8]">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-left border-b border-[#E1DED8]">
                  {['Código', 'Proyecto o actividad', 'Vigente', 'Responsable'].map((h) => <th key={h} className="px-3 py-3 font-bold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {proyectos.map((p) => (
                  <tr key={p.id} className="border-b border-[#EEECE7] align-top">
                    <td className="px-3 py-2.5 text-[#55534F] whitespace-nowrap">{p.codigo_sigep}</td>
                    <td className="px-3 py-2.5 font-medium max-w-md">{p.nombre}<div className="text-[#8A8882] font-normal">{p.apertura_programatica}</div></td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(p.presupuesto_vigente)}</td>
                    <td className="px-3 py-2.5">
                      <select aria-label={`Responsable de ${p.nombre}`} value={p.responsable_id} onChange={(e) => cambiar(p.id, e.target.value)}
                        className="rounded-md border border-[#CFCCC6] bg-white px-2 py-1.5 max-w-[16rem]">
                        {asig.responsables.map((r) => <option key={r.id} value={r.id}>{r.cargo}</option>)}
                      </select>
                      <div className="text-[#8A8882] mt-0.5">{p.direccion}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-[#6B6964]">{proyectos.length} de {asig.proyectos.length} ítems</p>
        </section>
      )}

      {dialogo && <UsuarioDialog inicial={dialogo} direcciones={Array.from(new Set(usuarios.map((u) => u.direccion).filter((d): d is string => !!d)))} onClose={() => setDialogo(null)}
        onSaved={() => { setDialogo(null); setAviso('Usuario guardado.'); cargar(); }} />}
    </div>
  );
};
