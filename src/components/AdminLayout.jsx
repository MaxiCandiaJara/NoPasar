import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from './Toast';
import { jsPDF } from 'jspdf';

const navItems = [
  {
    to: '/admin/solicitudes',
    label: 'Solicitudes',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  {
    to: '/admin/territorios',
    label: 'Territorios',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
  },
  {
    to: '/admin/calles',
    label: 'Calles',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    to: '/admin/no-pasar',
    label: 'No Pasar',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
      </svg>
    ),
  },
  {
    to: '/admin/historial',
    label: 'Historial',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
];

export default function AdminLayout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      // ── Fetch data ──────────────────────────────────────────────────────────
      const { data: territoriesData, error } = await supabase
        .from('territories')
        .select('id, nombre, numero, streets(id, nombre, no_pasar(id, numero))')
        .order('numero', { ascending: true });

      if (error) throw error;
      if (!territoriesData?.length) {
        toast.error('No hay datos disponibles para exportar.');
        return;
      }

      // ── Build territory groups ──────────────────────────────────────────────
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
        return;
      }

      // ── Flatten all entries with their territory number ────────────────────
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
      const ROWS_PER_COL = Math.floor((BOTTOM - CONTENT_Y) / ROW_H);

      // ── Balance entries across columns to fit 1 page ──────────────────────
      const totalRows = allRows.length;
      const rowsPerCol = Math.ceil(totalRows / NUM_COLS);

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

      const year = new Date().getFullYear();
      const doc  = new jsPDF('l', 'mm', 'a4');

      // ── Draw title bar ────────────────────────────────────────────────────
      doc.setFillColor(...C_TITLE_BG);
      doc.rect(ML, TITLE_Y, PAGE_W - ML - MR, TITLE_H, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...C_TITLE_TXT);
      doc.text(
        `Cong. Vicu\u00f1a mackenna ${year}`,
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
        // Vertical separator between Terr. and Dirección in header
        doc.setDrawColor(...C_BORDER);
        doc.setLineWidth(0.15);
        doc.line(cx + TERR_W, HDR_Y, cx + TERR_W, HDR_Y + HDR_H);
      }
      // Vertical separators between columns (full height)
      doc.setDrawColor(...C_BORDER);
      doc.setLineWidth(0.3);
      for (let c = 1; c < NUM_COLS; c++) {
        const lx = ML + c * COL_W;
        doc.line(lx, HDR_Y, lx, BOTTOM);
      }
      // Border under headers
      doc.setDrawColor(100, 100, 100);
      doc.setLineWidth(0.3);
      doc.line(ML, HDR_Y + HDR_H, PAGE_W - MR, HDR_Y + HDR_H);

      // ── Stream all entries across columns ─────────────────────────────────
      // Multiple territories stack within the same column
      let col = 0;
      let y = CONTENT_Y;

      for (let i = 0; i < allRows.length; i++) {
        const row = allRows[i];
        const palette = getColor(row.num);

        // If column is full, move to next
        if (y + ROW_H > BOTTOM) {
          col++;
          y = CONTENT_Y;
          if (col >= NUM_COLS) break; // safety: don't overflow
        }

        const cx = ML + col * COL_W;

        // Row background
        doc.setFillColor(...palette.row);
        doc.rect(cx, y, COL_W, ROW_H, 'F');

        // Territory number cell (darker)
        doc.setFillColor(...palette.cell);
        doc.rect(cx, y, TERR_W, ROW_H, 'F');

        // Territory number text (on every row)
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.5);
        doc.setTextColor(0, 0, 0);
        doc.text(String(row.num), cx + TERR_W / 2, y + ROW_H - 0.6, { align: 'center' });

        // Address text
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5);
        doc.setTextColor(0, 0, 0);
        doc.text(row.address, cx + TERR_W + 0.7, y + ROW_H - 0.6, {
          maxWidth: COL_W - TERR_W - 1.2
        });

        // Thin vertical separator between Terr. and Dirección
        doc.setDrawColor(...C_BORDER);
        doc.setLineWidth(0.1);
        doc.line(cx + TERR_W, y, cx + TERR_W, y + ROW_H);

        // Thin bottom border
        doc.setDrawColor(...C_BORDER);
        doc.setLineWidth(0.08);
        doc.line(cx, y + ROW_H, cx + COL_W, y + ROW_H);

        y += ROW_H;
      }

      // ── Outer border ──────────────────────────────────────────────────────
      doc.setDrawColor(80, 80, 80);
      doc.setLineWidth(0.4);
      doc.rect(ML, TITLE_Y, PAGE_W - ML - MR, BOTTOM - TITLE_Y);

      // ── Save ──────────────────────────────────────────────────────────────
      doc.save(`NoPasar_${year}.pdf`);
      toast.success('Lista No Pasar exportada correctamente.');
    } catch (err) {
      console.error(err);
      toast.error('Error al generar el archivo PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--color-surface)' }}>
      {/* Sidebar */}
      <aside className="hidden md:flex md:w-64 flex-col border-r border-white/5"
        style={{ background: 'var(--color-surface-raised)' }}>
        {/* Logo */}
        <div className="p-5 border-b border-white/5">
          <Link to="/admin/solicitudes" className="flex items-center gap-3 no-underline">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, var(--color-brand-500), var(--color-brand-700))' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s-8-4.5-8-11.8A8 8 0 0112 2a8 8 0 018 8.2c0 7.3-8 11.8-8 11.8z" />
              </svg>
            </div>
            <div>
              <span className="text-sm font-bold text-white">Admin Panel</span>
              <p className="text-xs text-slate-500 m-0">TerritoryApp</p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium no-underline transition-all duration-200 ${
                  isActive
                    ? 'text-brand-400'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                style={isActive ? { background: 'rgba(216, 130, 51, 0.1)', color: 'var(--color-brand-400)' } : {}}
              >
                {item.icon}
                {item.label}
                {isActive && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-brand-400)' }} />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Export Button in Sidebar */}
        <div className="p-3 border-t border-white/5">
          <button
            onClick={handleExportPDF}
            className="btn btn-secondary w-full text-xs py-2 px-3 flex items-center justify-center gap-2"
            disabled={exporting}
            id="sidebar-export-pdf-btn"
          >
            {exporting ? (
              <>
                <div className="spinner spinner-sm" style={{ borderTopColor: 'currentColor' }}></div>
                Exportando...
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
        </div>

        {/* User section */}
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-slate-300">
              {user?.email?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-300 truncate m-0">{user?.email}</p>
              <p className="text-xs text-slate-600 m-0">Administrador</p>
            </div>
          </div>
          <button onClick={handleSignOut} className="btn btn-secondary btn-sm w-full text-xs">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="flex-1 flex flex-col">
        <header className="md:hidden flex items-center justify-between px-4 h-14 border-b border-white/5"
          style={{ background: 'var(--color-surface-raised)' }}>
          <span className="text-sm font-bold text-white">Admin Panel</span>
          <div className="flex items-center gap-2">
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`p-2 rounded-lg transition-colors no-underline ${
                    isActive ? 'text-brand-400' : 'text-slate-500'
                  }`}
                  style={isActive ? { background: 'rgba(216, 130, 51, 0.1)', color: 'var(--color-brand-400)' } : {}}
                  title={item.label}
                >
                  {item.icon}
                </Link>
              );
            })}
            <button
              onClick={handleExportPDF}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-300 transition-colors"
              disabled={exporting}
              title="Exportar lista No Pasar (PDF)"
            >
              {exporting ? (
                <div className="spinner spinner-sm" style={{ borderTopColor: 'currentColor' }}></div>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              )}
            </button>
            <button onClick={handleSignOut} className="p-2 rounded-lg text-slate-500 hover:text-slate-300 transition-colors" title="Cerrar sesión">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
