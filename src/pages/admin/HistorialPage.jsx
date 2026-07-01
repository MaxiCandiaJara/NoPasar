import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../hooks/useAuth';

export default function HistorialPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reverting, setReverting] = useState(null);
  const [filterAction, setFilterAction] = useState('');

  useEffect(() => {
    fetchLogs();
  }, [filterAction]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('audit_log')
        .select('*')
        .eq('table_name', 'no_pasar')
        .order('created_at', { ascending: false })
        .limit(100);

      if (filterAction) {
        query = query.eq('action', filterAction);
      }

      const { data, error } = await query;
      if (error) throw error;
      setLogs(data || []);
    } catch (err) {
      toast.error('Error al cargar historial');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRevert = async (log) => {
    if (log.reverted) {
      toast.error('Esta acción ya fue revertida.');
      return;
    }

    setReverting(log.id);
    try {
      if (log.action === 'INSERT') {
        // Revert INSERT → delete the record that was created
        const { error } = await supabase
          .from('no_pasar')
          .delete()
          .eq('id', log.record_id);
        if (error) throw error;

      } else if (log.action === 'DELETE') {
        // Revert DELETE → re-insert with the old data
        const oldData = log.old_data;
        const { error } = await supabase
          .from('no_pasar')
          .insert({
            id: log.record_id,
            street_id: oldData.street_id,
            numero: oldData.numero,
          });
        if (error) throw error;

      } else if (log.action === 'UPDATE') {
        // Revert UPDATE → restore old_data
        const oldData = log.old_data;
        const { error } = await supabase
          .from('no_pasar')
          .update({
            street_id: oldData.street_id,
            numero: oldData.numero,
          })
          .eq('id', log.record_id);
        if (error) throw error;
      }

      // Mark the audit log entry as reverted
      const { error: markError } = await supabase
        .from('audit_log')
        .update({ reverted: true })
        .eq('id', log.id);
      if (markError) throw markError;

      // Log the revert action itself
      await supabase.from('audit_log').insert({
        table_name: 'no_pasar',
        record_id: log.record_id,
        action: log.action === 'INSERT' ? 'DELETE' : log.action === 'DELETE' ? 'INSERT' : 'UPDATE',
        old_data: log.new_data,
        new_data: log.old_data,
        performed_by: user?.email || 'desconocido',
      });

      toast.success('Acción revertida correctamente.');
      fetchLogs();
    } catch (err) {
      console.error('Revert error:', err);
      toast.error(`Error al revertir: ${err.message}`);
    } finally {
      setReverting(null);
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

  const actionLabel = (action) => {
    const map = {
      INSERT: 'Creó',
      UPDATE: 'Editó',
      DELETE: 'Eliminó',
    };
    return map[action] || action;
  };

  const actionBadgeClass = (action) => {
    const map = {
      INSERT: 'badge-insert',
      UPDATE: 'badge-update',
      DELETE: 'badge-delete',
    };
    return map[action] || '';
  };

  const getDescription = (log) => {
    // Try to build a human-readable description
    const data = log.action === 'DELETE' ? log.old_data : log.new_data;
    if (!data) return '—';

    const parts = [];
    if (data.street_name) parts.push(data.street_name);
    if (data.numero) parts.push(`#${data.numero}`);

    if (parts.length > 0) return parts.join(' ');

    // Fallback: just show numero
    return data.numero ? `#${data.numero}` : '—';
  };

  const getChangeDetail = (log) => {
    if (log.action === 'UPDATE' && log.old_data && log.new_data) {
      const changes = [];
      if (log.old_data.numero !== log.new_data.numero) {
        changes.push(`Número: ${log.old_data.numero} → ${log.new_data.numero}`);
      }
      if (log.old_data.street_id !== log.new_data.street_id) {
        const oldStreet = log.old_data.street_name || 'anterior';
        const newStreet = log.new_data.street_name || 'nueva';
        changes.push(`Calle: ${oldStreet} → ${newStreet}`);
      }
      return changes.length > 0 ? changes.join(' · ') : null;
    }
    return null;
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white m-0">Historial</h2>
          <p className="text-sm text-slate-500 m-0 mt-1">
            {logs.length} {logs.length === 1 ? 'registro' : 'registros'} de cambios
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 mb-5 p-1 rounded-xl w-fit" style={{ background: 'rgba(255,255,255,0.03)' }}>
        {[
          { value: '', label: 'Todos' },
          { value: 'INSERT', label: 'Creados' },
          { value: 'UPDATE', label: 'Editados' },
          { value: 'DELETE', label: 'Eliminados' },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFilterAction(tab.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
              filterAction === tab.value
                ? 'text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-300'
            }`}
            style={filterAction === tab.value ? {
              background: 'rgba(255,255,255,0.08)',
            } : {}}
            id={`historial-filter-${tab.value || 'all'}`}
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
      ) : logs.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-4 text-slate-600">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <p className="text-slate-500 m-0">
            {filterAction ? 'No hay registros con este filtro.' : 'No hay cambios registrados aún.'}
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Acción</th>
                  <th>Dirección</th>
                  <th>Detalle</th>
                  <th>Usuario</th>
                  <th>Estado</th>
                  <th className="text-right">Revertir</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const changeDetail = getChangeDetail(log);

                  return (
                    <tr key={log.id} style={log.reverted ? { opacity: 0.5 } : {}}>
                      <td className="text-xs text-slate-400 whitespace-nowrap">
                        {formatDate(log.created_at)}
                      </td>
                      <td>
                        <span className={`badge ${actionBadgeClass(log.action)} ${log.reverted ? 'badge-reverted' : ''}`}>
                          {actionLabel(log.action)}
                        </span>
                      </td>
                      <td className="font-medium text-white">
                        {getDescription(log)}
                      </td>
                      <td className="text-xs text-slate-400">
                        {changeDetail || '—'}
                      </td>
                      <td className="text-xs text-slate-400">
                        {log.performed_by || '—'}
                      </td>
                      <td>
                        {log.reverted ? (
                          <span className="badge badge-reverted">Revertido</span>
                        ) : (
                          <span className="text-xs text-slate-500">Activo</span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end">
                          {!log.reverted ? (
                            <button
                              onClick={() => handleRevert(log)}
                              className="btn btn-secondary btn-sm"
                              disabled={reverting === log.id}
                              title="Revertir esta acción"
                            >
                              {reverting === log.id ? (
                                <div className="spinner spinner-sm" style={{ borderTopColor: 'currentColor' }}></div>
                              ) : (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="1 4 1 10 7 10" />
                                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                                </svg>
                              )}
                              Revertir
                            </button>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
