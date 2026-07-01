import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';

export default function PublicLayout() {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-xl border-b border-white/5"
        style={{ background: 'rgba(15, 17, 23, 0.85)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-3 no-underline group">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, var(--color-brand-500), var(--color-brand-700))' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <h1 className="text-base font-bold text-white m-0 leading-tight group-hover:text-brand-400 transition-colors">
                  TerritoryApp
                </h1>
                <p className="text-xs text-slate-500 m-0 leading-tight">Gestión de Territorios</p>
              </div>
            </Link>

            {!isHome && (
              <Link to="/" className="btn btn-secondary btn-sm no-underline">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                Territorios
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs text-slate-600 m-0">
            <span
              onDoubleClick={() => navigate('/admin/login')}
              style={{ cursor: 'text' }}
              title=""
            >
              TerritoryApp
            </span>
            {' '}© {new Date().getFullYear()} — Gestión de territorios de la congregación
          </p>
        </div>
      </footer>
    </div>
  );
}
