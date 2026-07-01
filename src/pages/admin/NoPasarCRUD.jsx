import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../hooks/useAuth';
import { jsPDF } from 'jspdf';

export default function NoPasarCRUD() {
  const toast = useToast();
  const { user } = useAuth();
  const [entries, setEntries] = useState([]);
  const [territories, setTerritories] = useState([]);
  const [allStreets, setAllStreets] = useState([]);
  
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [filterTerritory, setFilterTerritory] = useState('');
  const [filterStreet, setFilterStreet] = useState('');
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  
  // Form state
  // We need territory_id just to filter the street_id dropdown
  const [formTerritoryId, setFormTerritoryId] = useState(''); 
  const [form, setForm] = useState({ street_id: '', numero: '' });
  
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [exporting, setExporting] = useState(false);

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      // Fetch all territories with streets and no_pasar entries
      const { data: territoriesData, error } = await supabase
        .from('territories')
        .select(`
          id,
          nombre,
          numero,
          streets (
            id,
            nombre,
            no_pasar (
              id,
              numero
            )
          )
        `)
        .order('numero', { ascending: true });

      if (error) throw error;

      if (!territoriesData || territoriesData.length === 0) {
        toast.error('No hay datos disponibles para exportar.');
        setExporting(false);
        return;
      }

      // Build territory groups
      const groups = [];
      for (const terr of territoriesData) {
        const entries = [];
        const sortedStreets = [...(terr.streets || [])].sort((a, b) =>
          a.nombre.localeCompare(b.nombre, undefined, { sensitivity: 'base' })
        );
        for (const st of sortedStreets) {
          const sortedNp = [...(st.no_pasar || [])].sort((a, b) =>
            a.numero.localeCompare(b.numero, undefined, { numeric: true, sensitivity: 'base' })
          );
          for (const np of sortedNp) {
            entries.push(`${st.nombre} ${np.numero}`);
          }
        }
        if (entries.length > 0) groups.push({ num: terr.numero, entries });
      }

      if (groups.length === 0) {
        toast.error('No hay direcciones No Pasar registradas para exportar.');
        setExporting(false);
        return;
      }

      // ── Flatten all entries with territory number ────────────────────────
      const allRows = [];
      for (const group of groups) {
        for (const addr of group.entries) {
          allRows.push({ num: group.num, address: addr });
        }
      }

      // ── Layout constants ────────────────────────────────────────────────────
      const PAGE_W    = 297;
      const PAGE_H    = 210;
      const ML        = 3;
      const MR        = 3;
      const NUM_COLS  = 6;
      const COL_W     = (PAGE_W - ML - MR) / NUM_COLS;
      const TERR_W    = 9;
      const ROW_H     = 2.8;
      const TITLE_H   = 6;
      const HDR_H     = 4;
      const TITLE_Y   = 2;
      const HDR_Y     = TITLE_Y + TITLE_H;
      const CONTENT_Y = HDR_Y + HDR_H;
      const BOTTOM    = PAGE_H - 2;

      // ── Colour palette — unique pastel color per territory ─────────────────
      const TERRITORY_COLORS = [
        { row: [220, 230, 241], cell: [180, 198, 231] },  // 1
        { row: [252, 235, 214], cell: [248, 206, 169] },  // 2
        { row: [226, 239, 218], cell: [198, 224, 180] },  // 3
        { row: [255, 242, 204], cell: [255, 230, 153] },  // 4
        { row: [214, 220, 228], cell: [180, 198, 231] },  // 5
        { row: [228, 223, 236], cell: [204, 192, 218] },  // 6
        { row: [252, 228, 214], cell: [248, 203, 173] },  // 7
        { row: [217, 234, 211], cell: [182, 215, 168] },  // 8
        { row: [207, 226, 243], cell: [164, 194, 244] },  // 9
        { row: [234, 209, 220], cell: [213, 166, 189] },  // 10
        { row: [217, 210, 233], cell: [180, 167, 214] },  // 11
        { row: [208, 224, 227], cell: [162, 196, 201] },  // 12
        { row: [244, 204, 204], cell: [234, 153, 153] },  // 13
        { row: [182, 215, 168], cell: [147, 196, 125] },  // 14
        { row: [194, 218, 241], cell: [142, 186, 229] },  // 15
        { row: [234, 234, 234], cell: [204, 204, 204] },  // 16
        { row: [249, 203, 156], cell: [241, 175, 109] },  // 17
        { row: [213, 232, 212], cell: [169, 209, 142] },  // 18
      ];

      const getColor = (terrNum) => {
        const idx = (terrNum - 1) % TERRITORY_COLORS.length;
        return TERRITORY_COLORS[idx >= 0 ? idx : 0];
      };

      const C_TITLE_BG  = [0, 112, 60];
      const C_TITLE_TXT = [255, 255, 255];
      const C_HDR_BG    = [244, 176, 132];
      const C_HDR_TXT   = [0, 0, 0];
      const C_BORDER    = [180, 180, 180];

      const currentYear = new Date().getFullYear();
      const doc = new jsPDF('l', 'mm', 'a4');

      // ── Draw title bar ────────────────────────────────────────────────────
      doc.setFillColor(...C_TITLE_BG);
      doc.rect(ML, TITLE_Y, PAGE_W - ML - MR, TITLE_H, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...C_TITLE_TXT);
      doc.text(
        `Cong. Vicu\u00f1a mackenna ${currentYear}`,
        PAGE_W / 2, TITLE_Y + TITLE_H / 2 + 1.5, { align: 'center' }
      );

      // ── Draw column headers ───────────────────────────────────────────────
      for (let c = 0; c < NUM_COLS; c++) {
        const cx = ML + c * COL_W;
        doc.setFillColor(...C_HDR_BG);
        doc.rect(cx, HDR_Y, COL_W, HDR_H, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...C_HDR_TXT);
        doc.text('Terr.', cx + TERR_W / 2, HDR_Y + 2.8, { align: 'center' });
        doc.text('Direcci\u00f3n', cx + TERR_W + 1, HDR_Y + 2.8);
        doc.setDrawColor(...C_BORDER);
        doc.setLineWidth(0.15);
        doc.line(cx + TERR_W, HDR_Y, cx + TERR_W, HDR_Y + HDR_H);
      }
      doc.setDrawColor(...C_BORDER);
      doc.setLineWidth(0.3);
      for (let c = 1; c < NUM_COLS; c++) {
        const lx = ML + c * COL_W;
        doc.line(lx, HDR_Y, lx, BOTTOM);
      }
      doc.setDrawColor(100, 100, 100);
      doc.setLineWidth(0.3);
      doc.line(ML, HDR_Y + HDR_H, PAGE_W - MR, HDR_Y + HDR_H);

      // ── Stream all entries across columns ─────────────────────────────────
      let col = 0;
      let y = CONTENT_Y;

      for (let i = 0; i < allRows.length; i++) {
        const row = allRows[i];
        const palette = getColor(row.num);

        if (y + ROW_H > BOTTOM) {
          col++;
          y = CONTENT_Y;
          if (col >= NUM_COLS) break;
        }

        const cx = ML + col * COL_W;

        doc.setFillColor(...palette.row);
        doc.rect(cx, y, COL_W, ROW_H, 'F');

        doc.setFillColor(...palette.cell);
        doc.rect(cx, y, TERR_W, ROW_H, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.5);
        doc.setTextColor(0, 0, 0);
        doc.text(String(row.num), cx + TERR_W / 2, y + ROW_H - 0.6, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5);
        doc.setTextColor(0, 0, 0);
        doc.text(row.address, cx + TERR_W + 0.7, y + ROW_H - 0.6, {
          maxWidth: COL_W - TERR_W - 1.2
        });

        doc.setDrawColor(...C_BORDER);
        doc.setLineWidth(0.1);
        doc.line(cx + TERR_W, y, cx + TERR_W, y + ROW_H);

        doc.setDrawColor(...C_BORDER);
        doc.setLineWidth(0.08);
        doc.line(cx, y + ROW_H, cx + COL_W, y + ROW_H);

        y += ROW_H;
      }

      // ── Outer border ──────────────────────────────────────────────────────
      doc.setDrawColor(80, 80, 80);
      doc.setLineWidth(0.4);
      doc.rect(ML, TITLE_Y, PAGE_W - ML - MR, BOTTOM - TITLE_Y);

      // Download the PDF
      doc.save(`NoPasar_${currentYear}.pdf`);
      toast.success('Lista No Pasar exportada correctamente.');
    } catch (err) {
      console.error(err);
      toast.error('Error al generar el archivo PDF.');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [filterTerritory, filterStreet]);

  // When filter territory changes, clear street filter if the street doesn't belong to it
  useEffect(() => {
    if (filterTerritory && filterStreet) {
      const streetBelongs = allStreets.find(s => s.id === filterStreet && s.territory_id === filterTerritory);
      if (!streetBelongs) {
        setFilterStreet('');
      }
    }
  }, [filterTerritory]);

  // When form territory changes, clear form street
  useEffect(() => {
    if (formTerritoryId && form.street_id) {
       const streetBelongs = allStreets.find(s => s.id === form.street_id && s.territory_id === formTerritoryId);
       if (!streetBelongs) {
         setForm(prev => ({ ...prev, street_id: '' }));
       }
    }
  }, [formTerritoryId]);

  const fetchInitialData = async () => {
    try {
      const [terrRes, streetsRes] = await Promise.all([
        supabase.from('territories').select('*').order('numero', { ascending: true }),
        supabase.from('streets').select('*').order('nombre', { ascending: true })
      ]);
      setTerritories(terrRes.data || []);
      setAllStreets(streetsRes.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Error al cargar datos base');
    }
    fetchEntries();
  };

  const fetchEntries = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('no_pasar')
        .select('*, streets!inner(id, nombre, territory_id, territories(nombre, numero))')
        .order('numero', { ascending: true });

      if (filterStreet) {
        query = query.eq('street_id', filterStreet);
      } else if (filterTerritory) {
        query = query.eq('streets.territory_id', filterTerritory);
      }

      const { data, error } = await query;
      if (error) throw error;
      setEntries(data || []);
    } catch (err) {
      toast.error('Error al cargar direcciones de no pasar');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (entry = null) => {
    if (entry) {
      setEditing(entry);
      setFormTerritoryId(entry.streets?.territory_id || '');
      setForm({ street_id: entry.street_id, numero: entry.numero });
    } else {
      setEditing(null);
      setFormTerritoryId(filterTerritory || '');
      setForm({ street_id: filterStreet || '', numero: '' });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    setFormTerritoryId('');
    setForm({ street_id: '', numero: '' });
  };

  const getStreetName = (streetId) => {
    const street = allStreets.find(s => s.id === streetId);
    return street?.nombre || '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.street_id || !form.numero.trim()) {
      toast.error('La calle y el número son obligatorios.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        street_id: form.street_id,
        numero: form.numero.trim(),
      };

      if (editing) {
        // Log UPDATE to audit_log
        const oldData = {
          street_id: editing.street_id,
          numero: editing.numero,
          street_name: editing.streets?.nombre || getStreetName(editing.street_id),
        };
        const newData = {
          street_id: payload.street_id,
          numero: payload.numero,
          street_name: getStreetName(payload.street_id),
        };

        const { error } = await supabase.from('no_pasar').update(payload).eq('id', editing.id);
        if (error) throw error;

        await supabase.from('audit_log').insert({
          table_name: 'no_pasar',
          record_id: editing.id,
          action: 'UPDATE',
          old_data: oldData,
          new_data: newData,
          performed_by: user?.email || 'desconocido',
        });

        toast.success('Entrada actualizada.');
      } else {
        const { data: inserted, error } = await supabase.from('no_pasar').insert(payload).select().single();
        if (error) throw error;

        // Log INSERT to audit_log
        await supabase.from('audit_log').insert({
          table_name: 'no_pasar',
          record_id: inserted.id,
          action: 'INSERT',
          old_data: null,
          new_data: {
            street_id: payload.street_id,
            numero: payload.numero,
            street_name: getStreetName(payload.street_id),
          },
          performed_by: user?.email || 'desconocido',
        });

        toast.success('Entrada creada.');
      }

      closeModal();
      fetchEntries();
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry) => {
    if (deleting === entry.id) {
      try {
        // Log DELETE to audit_log before deleting
        await supabase.from('audit_log').insert({
          table_name: 'no_pasar',
          record_id: entry.id,
          action: 'DELETE',
          old_data: {
            street_id: entry.street_id,
            numero: entry.numero,
            street_name: entry.streets?.nombre || getStreetName(entry.street_id),
          },
          new_data: null,
          performed_by: user?.email || 'desconocido',
        });

        const { error } = await supabase.from('no_pasar').delete().eq('id', entry.id);
        if (error) throw error;
        toast.success('Entrada eliminada.');
        setDeleting(null);
        fetchEntries();
      } catch (err) {
        toast.error(`Error: ${err.message}`);
      }
    } else {
      setDeleting(entry.id);
      setTimeout(() => setDeleting(prev => prev === entry.id ? null : prev), 3000);
    }
  };

  const filteredStreets = allStreets.filter(s => filterTerritory ? s.territory_id === filterTerritory : true);
  const formFilteredStreets = allStreets.filter(s => formTerritoryId ? s.territory_id === formTerritoryId : true);
  
  const getTerritoryLabel = (t) => `#${t.numero} — ${t.nombre}`;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white m-0">No Pasar</h2>
          <p className="text-sm text-slate-500 m-0 mt-1">{entries.length} direcciones registradas</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleExportPDF}
            className="btn btn-secondary flex items-center gap-2"
            id="export-pdf-btn"
            disabled={exporting}
          >
            {exporting ? (
              <>
                <div className="spinner spinner-sm" style={{ borderTopColor: 'currentColor' }}></div>
                Exportando...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
                Exportar lista No Pasar (PDF)
              </>
            )}
          </button>
          <button onClick={() => openModal()} className="btn btn-primary" id="add-nopasar-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Nueva dirección
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-4 flex-wrap">
        <select
          className="form-select max-w-xs"
          value={filterTerritory}
          onChange={(e) => setFilterTerritory(e.target.value)}
          id="filter-territory"
        >
          <option value="">Todos los territorios</option>
          {territories.map(t => (
            <option key={t.id} value={t.id}>{getTerritoryLabel(t)}</option>
          ))}
        </select>
        
        <select
          className="form-select max-w-xs"
          value={filterStreet}
          onChange={(e) => setFilterStreet(e.target.value)}
          id="filter-street"
          disabled={!filterTerritory && allStreets.length === 0}
        >
          <option value="">Todas las calles</option>
          {filteredStreets.map(s => (
            <option key={s.id} value={s.id}>{s.nombre}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl animate-shimmer" style={{ background: 'rgba(255,255,255,0.03)' }} />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-500 m-0">
            {filterStreet || filterTerritory ? 'No hay direcciones para estos filtros.' : 'No hay direcciones registradas.'}
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Territorio</th>
                  <th>Calle</th>
                  <th>Número</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <span className="text-xs text-slate-400">
                        #{entry.streets?.territories?.numero} — {entry.streets?.territories?.nombre}
                      </span>
                    </td>
                    <td className="font-medium text-white">{entry.streets?.nombre}</td>
                    <td>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold" style={{ background: 'rgba(255,255,255,0.06)' }}>
                        {entry.numero}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openModal(entry)} className="btn btn-secondary btn-sm">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Editar
                        </button>
                        <button
                          onClick={() => handleDelete(entry)}
                          className={`btn btn-sm ${deleting === entry.id ? 'btn-danger' : 'btn-secondary'}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                          </svg>
                          {deleting === entry.id ? '¿Confirmar?' : 'Eliminar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md glass-card p-6 animate-fade-in-up" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-white m-0">
                {editing ? 'Editar dirección' : 'Nueva dirección'}
              </h3>
              <button onClick={closeModal} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" id="nopasar-form">
              <div>
                <label className="form-label" htmlFor="nopasar-territory">Territorio (para filtrar calles)</label>
                <select
                  id="nopasar-territory"
                  className="form-select"
                  value={formTerritoryId}
                  onChange={(e) => setFormTerritoryId(e.target.value)}
                >
                  <option value="">Seleccionar territorio...</option>
                  {territories.map(t => (
                    <option key={t.id} value={t.id}>{getTerritoryLabel(t)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="nopasar-street">Calle</label>
                <select
                  id="nopasar-street"
                  className="form-select"
                  value={form.street_id}
                  onChange={(e) => setForm(prev => ({ ...prev, street_id: e.target.value }))}
                  required
                >
                  <option value="">Seleccionar calle</option>
                  {formFilteredStreets.map(s => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="nopasar-numero">Número</label>
                <input
                  id="nopasar-numero"
                  type="text"
                  className="form-input"
                  placeholder="Ej: 42"
                  value={form.numero}
                  onChange={(e) => setForm(prev => ({ ...prev, numero: e.target.value }))}
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>
                  {submitting ? (
                    <>
                      <div className="spinner spinner-sm" style={{ borderTopColor: 'white' }}></div>
                      Guardando...
                    </>
                  ) : (
                    editing ? 'Guardar cambios' : 'Crear entrada'
                  )}
                </button>
                <button type="button" onClick={closeModal} className="btn btn-secondary" disabled={submitting}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
