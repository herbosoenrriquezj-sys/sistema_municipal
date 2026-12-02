import React, { useState, useEffect } from 'react';
import { 
  Users, Building, MapPin, DollarSign, CheckCircle2, AlertTriangle, 
  Send, MessageSquare, Search, Filter, ShieldCheck, Camera, Clock, 
  ExternalLink, ChevronRight, Phone, MessageCircle
} from 'lucide-react';
import { PublicProject, CitizenInquiry } from '../types';
import { transparencyService } from '../services/api';

interface CitizenPortalViewProps {
  currentRole: string;
  initialSubTab?: 'projects' | 'inquiries';
  navTrigger?: number;
  onSubTabChange?: (tab: 'projects' | 'inquiries') => void;
}

export const CitizenPortalView: React.FC<CitizenPortalViewProps> = ({
  currentRole,
  initialSubTab,
  navTrigger,
  onSubTabChange,
}) => {
  const [activeTab, setActiveTab] = useState<'projects' | 'inquiries'>(initialSubTab || 'projects');

  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab, navTrigger]);

  const handleTabChange = (tab: 'projects' | 'inquiries') => {
    setActiveTab(tab);
    onSubTabChange?.(tab);
  };
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [inquiries, setInquiries] = useState<CitizenInquiry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Formulario de consulta ciudadana
  const [citizenName, setCitizenName] = useState<string>('');
  const [citizenContact, setCitizenContact] = useState<string>('');
  const [organization, setOrganization] = useState<string>('Junta Vecinal');
  const [formDistrict, setFormDistrict] = useState<string>('Distrito 2');
  const [category, setCategory] = useState<string>('alerta_retraso');
  const [message, setMessage] = useState<string>('');
  const [submittingInquiry, setSubmittingInquiry] = useState<boolean>(false);
  const [inquirySuccess, setInquirySuccess] = useState<string | null>(null);

  // Estado para responder consultas (si es funcionario municipal)
  const [replyingInquiryId, setReplyingInquiryId] = useState<string | null>(null);
  const [officialResponseText, setOfficialResponseText] = useState<string>('');
  const [submittingReply, setSubmittingReply] = useState<boolean>(false);

  const districts = [
    'Todos',
    'Distrito 1',
    'Distrito 2',
    'Distrito 3',
    'Distrito 4',
    'Distrito 5',
  ];

  const loadData = async () => {
    try {
      setLoading(true);
      const resProjects = await transparencyService.getPublicProjects(selectedDistrict, searchQuery);
      setProjects(resProjects.projects || []);

      const resInquiries = await transparencyService.getInquiries(selectedDistrict);
      setInquiries(resInquiries || []);
    } catch (err) {
      console.error('Error cargando datos de transparencia:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDistrict, searchQuery]);

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizenName || !citizenContact || !message) {
      alert('Por favor complete los campos obligatorios.');
      return;
    }

    try {
      setSubmittingInquiry(true);
      await transparencyService.submitInquiry({
        district: formDistrict,
        citizen_name: citizenName,
        citizen_contact: citizenContact,
        organization,
        category,
        message
      });

      setInquirySuccess('¡Su consulta ha sido radicada oficialmente en el Sistema Municipal de Control Social!');
      setCitizenName('');
      setCitizenContact('');
      setMessage('');
      setTimeout(() => setInquirySuccess(null), 5000);
      loadData();
    } catch (err) {
      alert('Error enviando consulta.');
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const handleRespondInquiry = async (inquiryId: string) => {
    if (!officialResponseText) return;
    try {
      setSubmittingReply(true);
      await transparencyService.respondInquiry(inquiryId, officialResponseText);
      setReplyingInquiryId(null);
      setOfficialResponseText('');
      loadData();
    } catch (err) {
      alert('Error respondiendo consulta');
    } finally {
      setSubmittingReply(false);
    }
  };

  const isOfficial = ['alcalde', 'director_area', 'supervisor_fiscal'].includes(currentRole);

  return (
    <div className="space-y-5 sm:space-y-6 animate-fadeIn">
      {/* Banner de Identidad Institucional y Control Social */}
      <div className="bg-slate-900 rounded-xl p-4 sm:p-6 text-white border border-slate-800 shadow-xs relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-2">
          <div className="flex items-center space-x-2 text-sky-400 text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Ley 341 de Participación y Control Social · Sucre, Chuquisaca</span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
            Portal Ciudadano de Obras y Fiscalización Vecinal
          </h1>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Transparencia digital en tiempo real: Consulte el avance físico auditado, presupuestos asignados y fotos de inspección de las obras en su distrito municipal.
          </p>

          <div className="pt-1 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="bg-slate-800 text-slate-200 px-2.5 py-1 rounded border border-slate-700 text-[11px]">
              🏛️ Gobierno Autónomo Municipal de Sucre
            </span>
            <span className="bg-emerald-950/80 text-emerald-300 px-2.5 py-1 rounded border border-emerald-700/50 text-[11px]">
              ✓ Datos Públicos Verificados
            </span>
          </div>
        </div>
      </div>

      {/* Selector de Pestañas Principales */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex space-x-1.5 bg-slate-100 p-1 rounded-lg w-fit text-xs font-bold">
          <button
            onClick={() => handleTabChange('projects')}
            className={`px-3.5 py-1.5 rounded-md transition-all ${
              activeTab === 'projects'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Obras por Distrito ({projects.length})
          </button>
          <button
            onClick={() => handleTabChange('inquiries')}
            className={`px-3.5 py-1.5 rounded-md transition-all ${
              activeTab === 'inquiries'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Buzón Vecinal ({inquiries.length})
          </button>
        </div>

        {/* Filtro por Distrito */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none no-scrollbar">
          <span className="text-xs font-bold text-slate-500 flex items-center mr-1">
            <Filter className="w-3.5 h-3.5 mr-1 text-slate-400" /> Distrito:
          </span>
          {districts.map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDistrict(d)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                selectedDistrict === d
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* PESTAÑA 1: OBRAS PÚBLICAS POR DISTRITO */}
      {activeTab === 'projects' && (
        <div className="space-y-5">
          {/* Buscador de Obras */}
          <div className="relative max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar obra por nombre o barrio..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-sky-500"
            />
          </div>

          {loading ? (
            <div className="text-center py-12 text-slate-500 text-xs">Cargando obras públicas...</div>
          ) : projects.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center text-slate-500 text-xs border border-slate-200">
              No se encontraron obras para los filtros seleccionados.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {projects.map((p) => {
                const trafficBg =
                  p.traffic_light === 'green' ? 'bg-emerald-500' :
                  p.traffic_light === 'yellow' ? 'bg-amber-500' : 'bg-rose-600';
                const trafficText =
                  p.traffic_light === 'green' ? 'En Ruta Normal' :
                  p.traffic_light === 'yellow' ? 'En Alerta de Avance' : 'Atraso Crítico en Obra';

                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Imagen de Portada con Badge de Estado */}
                      <div className="relative h-44 w-full bg-slate-900 overflow-hidden">
                        <img
                          src={p.photos[0]}
                          alt={p.name}
                          className="w-full h-full object-cover opacity-90 hover:scale-105 transition-all duration-300"
                        />
                        <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs px-2.5 py-0.5 rounded text-[11px] font-mono font-bold text-slate-800 shadow-xs">
                          {p.code}
                        </div>
                        <div className={`absolute top-3 right-3 px-2.5 py-0.5 rounded text-[11px] font-bold text-white shadow-xs flex items-center space-x-1.5 ${trafficBg}`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                          <span>{trafficText}</span>
                        </div>
                        <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-black/65 backdrop-blur-xs px-2.5 py-1.5 rounded text-white text-xs flex items-center justify-between">
                          <span className="flex items-center truncate">
                            <MapPin className="w-3.5 h-3.5 mr-1 text-sky-400 flex-shrink-0" />
                            {p.location_name}
                          </span>
                        </div>
                      </div>

                      {/* Información de la Obra */}
                      <div className="p-4 sm:p-5 space-y-3">
                        <h3 className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {p.description}
                        </p>

                        {/* Barra de Avance Físico */}
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-slate-600">Avance Físico Auditado:</span>
                            <span className="text-slate-900 font-extrabold">{p.real_progress_pct}% <span className="text-slate-400 font-normal">/ {p.planned_progress_pct}% prog.</span></span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, p.real_progress_pct)}%` }}
                              className={`h-full rounded-full transition-all duration-500 ${trafficBg}`}
                            ></div>
                          </div>
                        </div>

                        {/* Ficha Rápida: Inversión y Supervisión */}
                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold block uppercase">Inversión Pública</span>
                            <span className="font-extrabold text-slate-900 text-xs sm:text-sm">Bs. {p.budget_allocated.toLocaleString()}</span>
                            <span className="text-[10px] text-slate-500 block truncate">{p.funding_source}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold block uppercase">Fiscal de Obras</span>
                            <span className="font-bold text-slate-800 truncate block">{p.supervisor_name}</span>
                            <span className="text-[10px] text-emerald-600 font-semibold block">Actas al día</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Botón para enviar consulta vecinal sobre esta obra */}
                    <div className="p-4 sm:p-5 pt-0">
                      <button
                        onClick={() => {
                          setActiveTab('inquiries');
                          setFormDistrict(p.location_name.split(',')[0].trim() || 'Distrito 2');
                          setMessage(`Consulta vecinal respecto a la obra ${p.code} (${p.name}): `);
                        }}
                        className="w-full py-2 rounded-lg bg-slate-50 hover:bg-sky-50 hover:text-sky-800 text-slate-700 text-xs font-bold transition-all flex items-center justify-center space-x-1.5 border border-slate-200"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Hacer Consulta o Reporte sobre esta Obra</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 2: BUZÓN DE CONTROL SOCIAL CIUDADANO (LEY 341) */}
      {activeTab === 'inquiries' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
          {/* Formulario para Vecinos y Juntas Vecinales */}
          <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3.5 h-fit">
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 flex items-center">
                <Send className="w-4 h-4 mr-1.5 text-sky-600" />
                Registrar Solicitud Vecinal
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Formulario directo para juntas vecinales, comités cívicos y ciudadanos de Sucre.
              </p>
            </div>

            {inquirySuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{inquirySuccess}</span>
              </div>
            )}

            <form onSubmit={handleSubmitInquiry} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Distrito Municipal</label>
                <select
                  value={formDistrict}
                  onChange={(e) => setFormDistrict(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg py-2 px-2.5 font-semibold"
                >
                  <option value="Distrito 1">Distrito 1 (Centro Histórico)</option>
                  <option value="Distrito 2">Distrito 2 (San Roque / Hosp. Universitario)</option>
                  <option value="Distrito 3">Distrito 3 (Lajastambo / Aeropuerto)</option>
                  <option value="Distrito 4">Distrito 4 (Azari)</option>
                  <option value="Distrito 5">Distrito 5 (San Juanillo / Rumi Rumi)</option>
                  <option value="Distritos Rurales">Distritos Rurales (6, 7, 8)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nombre Completo / Dirigente</label>
                <input
                  type="text"
                  placeholder="Ej: Mario Condori"
                  value={citizenName}
                  onChange={(e) => setCitizenName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg py-2 px-2.5"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Organización o Junta Vecinal</label>
                <input
                  type="text"
                  placeholder="Ej: Junta Vecinal Barrio Obrero Universitario"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg py-2 px-2.5"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Teléfono / WhatsApp</label>
                <input
                  type="text"
                  placeholder="Ej: 72891044"
                  value={citizenContact}
                  onChange={(e) => setCitizenContact(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg py-2 px-2.5"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tipo de Solicitud</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg py-2 px-2.5 font-semibold"
                >
                  <option value="alerta_retraso">Alerta de retraso o paralización</option>
                  <option value="solicitud_inspeccion">Solicitud de inspección técnica en barrio</option>
                  <option value="consulta">Consulta de cronograma de ejecución</option>
                  <option value="felicitacion">Felicitación por avance de obra</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Detalle del Requerimiento</label>
                <textarea
                  rows={3}
                  placeholder="Escriba su observación, duda o requerimiento vecinal..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5"
                  required
                ></textarea>
              </div>

              <button
                type="submit"
                disabled={submittingInquiry}
                className="w-full py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-bold shadow-xs transition-all flex items-center justify-center space-x-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingInquiry ? 'Radicando...' : 'Enviar Requerimiento'}</span>
              </button>
            </form>
          </div>

          {/* Listado Público de Consultas y Respuestas Oficiales */}
          <div className="lg:col-span-2 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-xs sm:text-sm text-slate-800 uppercase tracking-wider flex items-center">
                <MessageSquare className="w-4 h-4 mr-1.5 text-sky-600" />
                Consultas Vecinales y Respuestas Oficiales ({inquiries.length})
              </h3>
              <span className="text-[11px] text-slate-500">Ley 341</span>
            </div>

            {inquiries.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center text-slate-500 text-xs border border-slate-200">
                Aún no hay requerimientos radicados para este distrito.
              </div>
            ) : (
              <div className="space-y-3">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-2.5 text-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[11px]">
                            {inq.district}
                          </span>
                          <span className="font-bold text-slate-900">{inq.citizen_name}</span>
                          {inq.organization && (
                            <span className="text-slate-400 italic">({inq.organization})</span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 mt-0.5 block">
                          Contacto: {inq.citizen_contact} · {new Date(inq.created_at).toLocaleDateString()}
                        </span>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold self-start sm:self-auto ${
                        inq.status === 'responded'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {inq.status === 'responded' ? '✓ Respondido Oficial' : 'Pendiente'}
                      </span>
                    </div>

                    <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200 leading-relaxed">
                      "{inq.message}"
                    </p>

                    {/* Respuesta Oficial */}
                    {inq.official_response ? (
                      <div className="bg-sky-50/70 p-3 rounded-lg border border-sky-200 space-y-1">
                        <div className="flex items-center space-x-1.5 text-sky-900 font-bold text-[11px]">
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-700" />
                          <span>Respuesta Oficial de la Supervisión Municipal:</span>
                        </div>
                        <p className="text-sky-950 font-medium leading-relaxed pl-5">
                          {inq.official_response}
                        </p>
                      </div>
                    ) : isOfficial ? (
                      <div>
                        {replyingInquiryId === inq.id ? (
                          <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-300">
                            <label className="font-bold text-slate-700 block text-[11px]">Redactar Respuesta Oficial para la Junta Vecinal:</label>
                            <textarea
                              rows={2}
                              value={officialResponseText}
                              onChange={(e) => setOfficialResponseText(e.target.value)}
                              placeholder="Indique las medidas técnicas adoptadas, fechas o aclaraciones..."
                              className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs"
                            ></textarea>
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleRespondInquiry(inq.id)}
                                disabled={submittingReply}
                                className="px-3 py-1.5 bg-sky-700 text-white rounded-lg font-bold text-xs"
                              >
                                {submittingReply ? 'Publicando...' : 'Publicar Respuesta'}
                              </button>
                              <button
                                onClick={() => setReplyingInquiryId(null)}
                                className="px-3 py-1.5 bg-slate-200 text-slate-700 rounded-lg font-bold text-xs"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setReplyingInquiryId(inq.id);
                              setOfficialResponseText('');
                            }}
                            className="px-3 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold text-xs transition-all"
                          >
                            + Responder Oficialmente
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

