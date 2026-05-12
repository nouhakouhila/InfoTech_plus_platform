export default function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100">
      <div className="flex flex-col items-center gap-6">

        {/* ── Animated logo ── */}
        <div className="relative flex items-center justify-center">

          {/*
            Two rings that expand outward and fade — "sonar" effect.
            They use animation-delay so they fire at different times,
            creating a continuous pulsing wave illusion.
          */}
          <div className="absolute inset-0 rounded-[26px] border-2 border-blue-500 animate-ping opacity-20" />
          <div
            className="absolute inset-0 rounded-[26px] border border-blue-400 opacity-0"
            style={{
              animation: 'ringOut 2s ease-out infinite',
              animationDelay: '0.4s',
            }}
          />

          {/* The shield icon box */}
          <div
            className="relative w-20 h-20 rounded-[22px] bg-blue-600 flex items-center justify-center shadow-lg"
            style={{ animation: 'pulseScale 2s ease-in-out infinite' }}
          >
            {/*
              Inline SVG shield with a checkmark inside.
              We use inline SVG here (not lucide) because we need
              full control over stroke animation later if needed.
            */}
            <svg
              className="w-9 h-9"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
        </div>

        {/* ── Brand text ── */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-blue-900">
            Infotech+
          </h1>
          <p className="text-sm text-blue-500 mt-0.5">
            Secure Admin Panel
          </p>
        </div>

        {/* ── Progress bar ── */}
        {/*
          The bar is a container with overflow-hidden.
          Inside, a div animates from left to right repeatedly.
          This is an "indeterminate" progress bar — we don't know
          exactly how long loading takes, so we just loop it.
        */}
        <div className="w-40 h-0.5 bg-blue-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 rounded-full"
            style={{ animation: 'slideBar 1.6s ease-in-out infinite' }}
          />
        </div>

        {/* ── Bouncing dots ── */}
        <div className="flex gap-2">
          {[0, 0.2, 0.4].map((delay, i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-blue-300"
              style={{
                animation: 'dotBounce 1.2s ease-in-out infinite',
                animationDelay: `${delay}s`,
              }}
            />
          ))}
        </div>

      </div>

      {/*
        Keyframe animations defined inline in a <style> tag.
        We can't use Tailwind for custom keyframes without tailwind.config.js changes,
        so this is the cleanest approach — self-contained in this component.
      */}
      <style>{`
        @keyframes pulseScale {
          0%, 100% { transform: scale(1); }
          50%       { transform: scale(1.06); }
        }

        @keyframes ringOut {
          0%   { transform: scale(0.85); opacity: 0.5; }
          100% { transform: scale(1.4);  opacity: 0; }
        }

        @keyframes slideBar {
          0%   { width: 30%; transform: translateX(-100%); }
          50%  { width: 50%; }
          100% { width: 30%; transform: translateX(350%); }
        }

        @keyframes dotBounce {
          0%, 100% { transform: translateY(0);   background: #93C5FD; }
          50%       { transform: translateY(-7px); background: #2563EB; }
        }
      `}</style>
    </div>
  )
}