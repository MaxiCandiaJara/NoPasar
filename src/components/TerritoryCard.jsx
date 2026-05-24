import { Link } from 'react-router-dom';

export default function TerritoryCard({ territory, index }) {
  return (
    <Link
      to={`/territorio/${territory.id}`}
      className={`glass-card overflow-hidden no-underline group cursor-pointer animate-fade-in-up`}
      style={{ animationDelay: `${index * 0.04}s` }}
      id={`territory-card-${territory.numero}`}
    >
      {/* Image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-white/5">
        {territory.imagen_url ? (
          <img
            src={territory.imagen_url}
            alt={`Territorio ${territory.numero}`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-slate-700">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
        )}

        {/* Number Badge */}
        <div className="absolute top-3 left-3">
          <span className="badge badge-number shadow-lg">
            #{territory.numero}
          </span>
        </div>

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      </div>

      {/* Info */}
      <div className="p-4">
        <h3 className="text-sm font-semibold text-white m-0 group-hover:text-brand-400 transition-colors">
          {territory.nombre}
        </h3>
        <p className="text-xs text-slate-500 mt-1 m-0">
          Territorio {territory.numero}
        </p>
      </div>
    </Link>
  );
}
