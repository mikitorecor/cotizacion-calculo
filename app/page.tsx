import Verificador from "@/components/Verificador";

function LogoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
      <path
        d="M6 3.75h9.2L19 7.55V19a1.25 1.25 0 0 1-1.25 1.25H6A1.25 1.25 0 0 1 4.75 19V5A1.25 1.25 0 0 1 6 3.75Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8.5 13.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="relative flex-1">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 pt-6 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/25">
            <LogoIcon />
          </span>
          <div>
            <p className="text-lg font-black leading-none tracking-tight">Cuadra</p>
            <p className="mt-0.5 text-xs text-ink-soft">Cuentas claras, siempre</p>
          </div>
        </div>
        <span className="rounded-full border border-cream-300 bg-white/70 px-3 py-1.5 text-xs font-bold text-brand-700">
          Soles (S/)
        </span>
      </header>

      <section className="mx-auto w-full max-w-3xl px-4 pb-8 pt-10 text-center sm:px-6 sm:pt-14">
        <span className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
          Verificador de cotizaciones y facturas
        </span>
        <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight text-balance text-ink sm:text-5xl">
          ¿Te cobraron bien?
          <br />
          <span className="text-brand-600">Compruébalo en segundos.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
          Sube las fotos o PDFs de tu cotización o factura. Revisamos cada fila y la suma total por ti.
          Sin registro.
        </p>
      </section>

      <Verificador />

      <footer className="mx-auto w-full max-w-3xl px-4 pb-10 text-center text-xs leading-relaxed text-ink-soft sm:px-6">
        Tus archivos solo se envían a la API de Gemini para el análisis y no se almacenan en ningún servidor.
      </footer>
    </main>
  );
}
