"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { comprimirImagen } from "@/lib/imagenes";
import { tamañoLegible } from "@/lib/formato";
import type { ResultadoVerificacion } from "@/lib/types";
import Resultado from "./Resultado";

const MAX_ARCHIVOS = 15;
/** Límite total para que la subida funcione también en Vercel (~4.5 MB). */
const MAX_BYTES_TOTAL = 4 * 1024 * 1024;
const TIPOS_PERMITIDOS = ["image/jpeg", "image/png", "application/pdf"];

type Archivo = {
  id: string;
  file: File;
  nombre: string;
  tamaño: number;
  esPdf: boolean;
  previewUrl: string | null;
};

function nuevoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function Verificador() {
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoVerificacion | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const resultadosRef = useRef<HTMLDivElement>(null);
  const urlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  async function agregarArchivos(entrantes: File[]) {
    if (cargando || procesando || entrantes.length === 0) return;
    setError(null);

    const cupo = Math.max(0, MAX_ARCHIVOS - archivos.length);
    const candidatos = entrantes.slice(0, cupo);
    const validos = candidatos.filter((f) => TIPOS_PERMITIDOS.includes(f.type));

    const avisos: string[] = [];
    const invalidos = candidatos.length - validos.length;
    if (invalidos > 0) avisos.push(`${invalidos} archivo(s) ignorado(s): solo se aceptan JPG, PNG o PDF.`);
    if (entrantes.length > cupo) avisos.push(`Máximo ${MAX_ARCHIVOS} archivos por pedido.`);

    if (validos.length === 0) {
      setError(avisos.join(" ") || "No se agregó ningún archivo.");
      return;
    }

    setProcesando(true);
    try {
      const nuevos: Archivo[] = [];
      let bytes = archivos.reduce((total, a) => total + a.tamaño, 0);
      let excedidos = 0;

      for (const original of validos) {
        const file = original.type === "application/pdf" ? original : await comprimirImagen(original);
        if (bytes + file.size > MAX_BYTES_TOTAL) {
          excedidos += 1;
          continue;
        }
        bytes += file.size;
        const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
        if (previewUrl) urlsRef.current.add(previewUrl);
        nuevos.push({
          id: nuevoId(),
          file,
          nombre: original.name,
          tamaño: file.size,
          esPdf: file.type === "application/pdf",
          previewUrl,
        });
      }

      if (excedidos > 0) {
        avisos.push(
          `${excedidos} archivo(s) no se agregaron porque el total supera 4 MB. Intenta con menos páginas o fotos más livianas.`,
        );
      }
      if (avisos.length > 0) setError(avisos.join(" "));
      if (nuevos.length > 0) setArchivos((prev) => [...prev, ...nuevos]);
    } finally {
      setProcesando(false);
    }
  }

  function abrirSelector() {
    if (cargando || procesando) return;
    inputRef.current?.click();
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const lista = Array.from(e.target.files ?? []);
    e.target.value = "";
    void agregarArchivos(lista);
  }

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!cargando && !procesando) setArrastrando(true);
  }

  function onDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setArrastrando(false);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setArrastrando(false);
    void agregarArchivos(Array.from(e.dataTransfer.files ?? []));
  }

  function mover(id: string, direccion: -1 | 1) {
    if (cargando) return;
    setArchivos((prev) => {
      const i = prev.findIndex((a) => a.id === id);
      const j = i + direccion;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
    setResultado(null);
  }

  function quitar(id: string) {
    if (cargando) return;
    setArchivos((prev) => {
      const objetivo = prev.find((a) => a.id === id);
      if (objetivo?.previewUrl) {
        URL.revokeObjectURL(objetivo.previewUrl);
        urlsRef.current.delete(objetivo.previewUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
    setResultado(null);
  }

  function quitarTodos() {
    if (cargando) return;
    archivos.forEach((a) => {
      if (a.previewUrl) {
        URL.revokeObjectURL(a.previewUrl);
        urlsRef.current.delete(a.previewUrl);
      }
    });
    setArchivos([]);
    setResultado(null);
    setError(null);
  }

  async function verificar() {
    if (archivos.length === 0 || cargando) return;
    setError(null);
    setResultado(null);
    setCargando(true);

    try {
      const form = new FormData();
      archivos.forEach((a) => form.append("archivos", a.file, a.file.name));

      const control = new AbortController();
      const corte = window.setTimeout(() => control.abort(), 70_000);
      let res: Response;
      try {
        res = await fetch("/api/verificar", { method: "POST", body: form, signal: control.signal });
      } finally {
        window.clearTimeout(corte);
      }
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.resultado) {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Ocurrió un error al verificar los archivos. Intenta de nuevo.",
        );
        return;
      }

      setResultado(data.resultado as ResultadoVerificacion);
      window.setTimeout(() => {
        resultadosRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("La verificación tardó demasiado y se canceló. Intenta de nuevo en unos segundos.");
      } else {
        setError("No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.");
      }
    } finally {
      setCargando(false);
    }
  }

  const totalBytes = archivos.reduce((total, a) => total + a.tamaño, 0);
  const ocupado = cargando || procesando;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
      <section className="rounded-[28px] border border-cream-200 bg-white/90 p-4 shadow-[0_24px_60px_-30px_rgba(122,23,23,0.45)] backdrop-blur-sm sm:p-6">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
          className="hidden"
          onChange={onInputChange}
        />

        <div
          role="button"
          tabIndex={0}
          aria-label="Subir o arrastrar archivos"
          onClick={abrirSelector}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              abrirSelector();
            }
          }}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={[
            "group flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-5 py-10 text-center transition-all duration-200 outline-none sm:py-12",
            "focus-visible:ring-4 focus-visible:ring-brand-200",
            arrastrando
              ? "scale-[1.01] border-brand-500 bg-brand-50"
              : "border-brand-200 bg-cream-50 hover:border-brand-500 hover:bg-cream-100",
            ocupado ? "pointer-events-none opacity-60" : "",
          ].join(" ")}
        >
          <span
            className={[
              "grid h-16 w-16 place-items-center rounded-2xl text-white shadow-lg transition-transform duration-200",
              arrastrando ? "scale-110 bg-brand-600 shadow-brand-600/40" : "bg-brand-600 shadow-brand-600/25 group-hover:-translate-y-0.5",
            ].join(" ")}
          >
            <IconoSubir className="h-8 w-8" />
          </span>
          <p className="mt-4 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
            {arrastrando
              ? "Suelta los archivos aquí"
              : procesando
                ? "Preparando tus archivos…"
                : "Sube o arrastra tus archivos"}
          </p>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-soft">
            Fotos o escaneos en <strong className="font-semibold text-ink">JPG, PNG</strong> o{" "}
            <strong className="font-semibold text-ink">PDF</strong>. Puedes subir varias páginas del mismo pedido.
          </p>
          <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-brand-700 shadow-sm ring-1 ring-cream-200">
            <IconoMas className="h-3.5 w-3.5" />
            Toca aquí para elegir archivos
          </span>
        </div>

        {archivos.length > 0 && (
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-sm font-bold text-ink">
                {archivos.length} {archivos.length === 1 ? "página" : "páginas"} en orden
                <span className="ml-2 font-medium text-ink-soft">({tamañoLegible(totalBytes)})</span>
              </p>
              <button
                type="button"
                onClick={quitarTodos}
                disabled={ocupado}
                className="text-xs font-bold text-brand-700 underline-offset-4 hover:underline disabled:opacity-50"
              >
                Quitar todos
              </button>
            </div>

            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {archivos.map((archivo, indice) => (
                <li
                  key={archivo.id}
                  className="anim-aparece group overflow-hidden rounded-2xl border border-cream-200 bg-cream-50 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-cream-100">
                    {archivo.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={archivo.previewUrl}
                        alt={`Vista previa de ${archivo.nombre}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-2 text-center">
                        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-600 text-white shadow-md shadow-brand-600/25">
                          <IconoPdf className="h-7 w-7" />
                        </span>
                        <span className="text-xs font-extrabold tracking-wide text-brand-800">PDF</span>
                      </div>
                    )}
                    <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs font-black text-white shadow-md ring-2 ring-white">
                      {indice + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => quitar(archivo.id)}
                      disabled={ocupado}
                      aria-label={`Quitar ${archivo.nombre}`}
                      className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-ink shadow-md ring-1 ring-cream-300 transition-colors hover:bg-brand-600 hover:text-white disabled:opacity-50"
                    >
                      <IconoX className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="border-t border-cream-200 bg-white px-2.5 pb-2 pt-2">
                    <p className="truncate text-xs font-semibold text-ink" title={archivo.nombre}>
                      {archivo.nombre}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-soft">{tamañoLegible(archivo.tamaño)}</p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => mover(archivo.id, -1)}
                        disabled={ocupado || indice === 0}
                        aria-label="Mover antes"
                        className="grid h-8 flex-1 place-items-center rounded-lg bg-cream-100 text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <IconoIzquierda className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => mover(archivo.id, 1)}
                        disabled={ocupado || indice === archivos.length - 1}
                        aria-label="Mover después"
                        className="grid h-8 flex-1 place-items-center rounded-lg bg-cream-100 text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <IconoDerecha className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 px-1 text-xs leading-relaxed text-ink-soft">
              Ordena las páginas igual que en el papel. Las fotos se optimizan automáticamente antes de enviarse.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="anim-aparece mt-5 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3.5 text-sm leading-relaxed text-brand-800"
          >
            <IconoAlerta className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <p>{error}</p>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={verificar}
            disabled={archivos.length === 0 || ocupado}
            className="group relative flex h-16 w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-brand-600 px-6 text-lg font-black tracking-tight text-white shadow-xl shadow-brand-600/30 transition-all duration-200 hover:bg-brand-700 hover:shadow-brand-700/35 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:bg-brand-200 disabled:text-white disabled:shadow-none"
          >
            {cargando ? (
              <>
                <IconoSpinner className="h-5 w-5 animate-spin" />
                Verificando {archivos.length} {archivos.length === 1 ? "página" : "páginas"}…
              </>
            ) : (
              <>
                <IconoEscudo className="h-5 w-5 transition-transform group-hover:scale-110" />
                Verificar Cotización
              </>
            )}
          </button>
          <p className="mt-3 text-center text-xs leading-relaxed text-ink-soft">
            {cargando
              ? "La IA está leyendo los documentos. Puede tardar unos segundos."
              : "Toca el botón cuando tengas todas las páginas del pedido."}
          </p>
        </div>
      </section>

      <div ref={resultadosRef} className="scroll-mt-4">
        {resultado && <Resultado resultado={resultado} />}
      </div>
    </div>
  );
}

/* ---------- Iconos ---------- */

type IconoProps = { className?: string };

function IconoSubir({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 15.5v2.75A1.75 1.75 0 0 0 6.25 20h11.5a1.75 1.75 0 0 0 1.75-1.75V15.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function IconoMas({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function IconoX({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function IconoIzquierda({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M14.5 6.5L9 12l5.5 5.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconoDerecha({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M9.5 6.5L15 12l-5.5 5.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconoPdf({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M7 3.75h6.8L18.5 8.4V19a1.25 1.25 0 0 1-1.25 1.25H7A1.25 1.25 0 0 1 5.75 19V5A1.25 1.25 0 0 1 7 3.75Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13.5 3.9V8.6h4.7" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8.75 13.5h6.5M8.75 16.5h4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconoAlerta({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7.5v5.2M12 16.2v.3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function IconoSpinner({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function IconoEscudo({ className }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 3.25l7 2.8v5.4c0 4.2-2.9 7.6-7 9.3-4.1-1.7-7-5.1-7-9.3v-5.4l7-2.8Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8.6 12.1l2.3 2.3 4.5-4.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
