import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../hooks/useAuth';

export default function SolicitudesCRUD() {
  const toast = useToast();
  const { user } = useAuth();
  const [solicitudes, setSolicitudes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterEstado, setFilterEstado] = useState('pendiente');
  const [processing, setProcessing] = useState(null);

  useEffect(() => {
    fetchSolicitudes();
  }, [filterEstado]);

  const fetchSolicitudes = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('solicitudes')
        .select('*, streets(nombre, territory_id, territories(nombre, numero))')
        .order('created_at', { ascending: false });

      if (filterEstado) {
        query = query.eq('estado', filterEstado);
      }

      const { data, error } = await query;
      if (error) throw error;
      setSolicitudes(data || []);
    } catch (err) {
      toast.error('Error al cargar solicitudes');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (solicitud) => {
    setProcessing(solicitud.id);
    try {
      if (solicitud.tipo === 'agregar') {
        // Insert into no_pasar using street_id
        const { data: inserted, error: insertError } = await supabase.from('no_pasar').insert({
          street_id: solicitud.street_id,
          numero: solicitud.numero,
        }).select().single();
        if (insertError) throw insertError;

        // Log to audit_log
        await supabase.from('audit_log').insert({
          table_name: 'no_pasar',
          record_id: inserted.id,
          action: 'INSERT',
          old_data: null,
          new_data: {
            street_id: solicitud.street_id,
            numero: solicitud.numero,
            street_name: solicitud.streets?.nombre || '',
          },
          performed_by: user?.email || 'desconocido',
        });
      } else if (solicitud.tipo === 'eliminar') {
        // Find the matching entry first for audit log
        const { data: existing } = await supabase
          .from('no_pasar')
          .select('id')
          .eq('street_id', solicitud.street_id)
          .eq('numero', solicitud.numero)
          .limit(1)
          .single();

        // Delete matching entry from no_pasar
        const { error: deleteError } = await supabase
          .from('no_pasar')
          .delete()
          .eq('street_id', solicitud.street_id)
          .eq('numero', solicitud.numero);
        if (deleteError) throw deleteError;

        // Log to audit_log
        if (existing) {
          await supabase.from('audit_log').insert({
            table_name: 'no_pasar',
            record_id: existing.id,
            action: 'DELETE',
            old_data: {
              street_id: solicitud.street_id,
              numero: solicitud.numero,
              street_name: solicitud.streets?.nombre || '',
            },
            new_data: null,
            performed_by: user?.email || 'desconocido',
          });
        }
      }

      // Update solicitud estado
      const { error: updateError } = await supabase
        .from('solicitudes')
        .update({ estado: 'aprobada' })
        .eq('id', solicitud.id);
      if (updateError) throw updateError;

      const streetName = solicitud.streets?.nombre || 'calle';
      toast.success(
        solicitud.tipo === 'agregar'
          ? `Dirección agregada a No Pasar: ${streetName} ${solicitud.numero}`
          : `Dirección eliminada de No Pasar: ${streetName} ${solicitud.numero}`
      );
      fetchSolicitudes();
    } catch (err) {
      toast.error(`Error al aprobar: ${err.message}`);
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (solicitud) => {
    setProcessing(solicitud.id);
    try {
      const { error } = await supabase
        .from('solicitudes')
        .update({ estado: 'rechazada' })
        .eq('id', solicitud.id);
      if (error) throw error;

      toast.success('Solicitud rechazada.');
      fetchSolicitudes();
    } catch (err) {
      toast.error(`Error al rechazar: ${err.message}`);
    } finally {
      setProcessing(null);
    }
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const estadoBadge = (estado) => {
    const classes = {
      pendiente: 'badge-pending',
      aprobada: 'badge-approved',
      rechazada: 'badge-rejected',
    };
    const labels = {
      pendiente: 'Pendiente',
      aprobada: 'Aprobada',
      rechazada: 'Rechazada',
    };
    return <span className={`badge ${classes[estado]}`}>{labels[estado]}</span>;
  };

  const tipoBadge = (tipo) => {
    return tipo === 'agregar' ? (
      <span className="badge badge-approved">+ Agregar</span>
    ) : (
      <span className="badge badge-rejected">− Eliminar</span>
    );
  };

  const pendingCount = solicitudes.length;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white m-0">Solicitudes</h2>
          <p className="text-sm text-slate-500 m-0 mt-1">
            {pendingCount} {filterEstado ? `solicitudes ${filterEstado}s` : 'solicitudes totales'}
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 mb-5 p-1 rounded-xl w-fit" style={{ background: 'rgba(255,255,255,0.03)' }}>
        {[
          { value: 'pendiente', label: 'Pendientes' },
          { value: 'aprobada', label: 'Aprobadas' },
          { value: 'rechazada', label: 'Rechazadas' },
          { value: '', label: 'Todas' },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFilterEstado(tab.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
              filterEstado === tab.value
                ? 'text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-300'
            }`}
            style={filterEstado === tab.value ? {
              background: 'rgba(255,255,255,0.08)',
            } : {}}
            id={`filter-tab-${tab.value || 'all'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl animate-shimmer" style={{ background: 'rgba(255,255,255,0.03)' }} />
          ))}
        </div>
      ) : solicitudes.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-4 text-slate-600">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <path d="M9 15l2 2 4-4" />
          </svg>
          <p className="text-slate-500 m-0">
            {filterEstado === 'pendiente' ? '¡No hay solicitudes pendientes!' : 'No hay solicitudes con este filtro.'}
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Informante</th>
                  <th>Territorio</th>
                  <th>Calle</th>
                  <th>Núm.</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  {filterEstado === 'pendiente' && <th className="text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {solicitudes.map((s) => (
                  <tr key={s.id}>
                    <td className="text-xs text-slate-400 whitespace-nowrap">{formatDate(s.created_at)}</td>
                    <td className="font-medium text-white">{s.nombre_informante}</td>
                    <td className="text-xs text-slate-400">
                      #{s.streets?.territories?.numero} — {s.streets?.territories?.nombre}
                    </td>
                    <td>{s.streets?.nombre}</td>
                    <td>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold" style={{ background: 'rgba(255,255,255,0.06)' }}>
                        {s.numero}
                      </span>
                    </td>
                    <td>{tipoBadge(s.tipo)}</td>
                    <td>{estadoBadge(s.estado)}</td>
                    {filterEstado === 'pendiente' && (
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(s)}
                            className="btn btn-success btn-sm"
                            disabled={processing === s.id}
                            title="Aprobar solicitud"
                          >
                            {processing === s.id ? (
                              <div className="spinner spinner-sm" style={{ borderTopColor: '#4ade80' }}></div>
                            ) : (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 6L9 17l-5-5" />
                              </svg>
                            )}
                            Aprobar
                          </button>
                          <button
                            onClick={() => handleReject(s)}
                            className="btn btn-danger btn-sm"
                            disabled={processing === s.id}
                            title="Rechazar solicitud"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                            Rechazar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
