"use client";

import type { FilaVerificada, ResultadoVerificacion } from "@/lib/types";
import { numero, soles, solesConSigno } from "@/lib/formato";

function textoDiferencia(diferencia: number): string {
  if (diferencia > 0) return `Cobran ${soles(diferencia)} de más`;
  if (diferencia < 0) return `Cobran ${soles(Math.abs(diferencia))} de menos`;
  return "Sin diferencia";
}

function FilaError({ fila }: { fila: FilaVerificada }) {
  return (
    <li className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-brand-900">
          Fila #{fila.orden}
          {fila.item !== null ? ` · Ítem ${numero(fila.item)}` : ""}
          {fila.codigo ? ` · ${fila.codigo}` : ""}
        </p>
        <span className="rounded-full bg-brand-600 px-3 py-1 text-xs font-black text-white">
          {textoDiferencia(fila.diferencia)}
        </span>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
        {fila.descripcion || "Sin descripción"}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-cream-200">
          <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">
            Cálculo · {numero(fila.cantidad)} × {soles(fila.precio_unitario)}
          </p>
          <p className="mt-0.5 font-mono text-lg font-black text-ink">
            {soles(fila.importe_calculado)}
          </p>
        </div>
        <div className="rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-brand-200">
          <p className="text-[11px] font-bold tracking-wider text-brand-700 uppercase">
            Importe en el documento
          </p>
          <p className="mt-0.5 font-mono text-lg font-black text-brand-700">
            {soles(fila.importe_declarado)}
          </p>
        </div>
      </div>
    </li>
  );
}

export default function Resultado({ resultado }: { resultado: ResultadoVerificacion }) {
  const {
    ok,
    filas,
    filas_ok,
    total_ok,
    numero_documento,
    suma_importes,
    subtotal_declarado,
    igv_declarado,
    total_declarado,
    diferencia_total,
  } = resultado;

  const filasMalas = filas.filter((f) => !f.ok);

  return (
    <div className="mt-8 space-y-5">
      {/* ---------- BANNER PRINCIPAL ---------- */}
      {ok ? (
        <section className="anim-fade-up overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-500 via-emerald-600 to-emerald-700 p-6 text-white shadow-[0_28px_60px_-28px_rgba(5,122,85,0.65)] sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-3xl ring-1 ring-white/30">
              ✅
            </span>
            <div>
              <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                TODO CUADRA PERFECTO
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
                Cada fila y la suma total coinciden con el documento.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-white/15 p-5 ring-1 ring-white/25">
            <p className="text-[11px] font-bold tracking-[0.2em] text-emerald-50/80 uppercase">
              Total verificado
            </p>
            <p className="mt-1 text-4xl font-black tracking-tight tabular-nums sm:text-5xl">
              {soles(suma_importes)}
            </p>
            <p className="mt-1.5 text-xs text-emerald-50/85">
              Soles · {filas.length} {filas.length === 1 ? "ítem revisado" : "ítems revisados"}
              {numero_documento ? ` · Doc. ${numero_documento}` : ""}
            </p>
          </div>
        </section>
      ) : (
        <section className="anim-fade-up overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-6 text-white shadow-[0_28px_60px_-28px_rgba(153,27,27,0.65)] sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-3xl ring-1 ring-white/30">
              ❌
            </span>
            <div>
              <h2 className="text-2xl font-black tracking-tight sm:text-3xl">ERROR DETECTADO</h2>
              <p className="mt-1 text-sm leading-relaxed text-brand-50/90">
                {filasMalas.length > 0 && !total_ok
                  ? `Hay ${filasMalas.length} ${filasMalas.length === 1 ? "fila con error" : "filas con error"} y la suma final no coincide.`
                  : filasMalas.length > 0
                    ? `Hay ${filasMalas.length} ${filasMalas.length === 1 ? "fila con error" : "filas con error"} en el documento.`
                    : "La suma de los ítems no coincide con el total del documento."}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-white/15 p-5 ring-1 ring-white/25">
            {!total_ok && diferencia_total !== null ? (
              <>
                <p className="text-[11px] font-bold tracking-[0.2em] text-brand-50/80 uppercase">
                  Diferencia en el total del documento
                </p>
                <p className="mt-1 text-4xl font-black tracking-tight tabular-nums sm:text-5xl">
                  {solesConSigno(diferencia_total)}
                </p>
                <p className="mt-1.5 text-xs text-brand-50/85">
                  {textoDiferencia(diferencia_total)} · Suma de ítems {soles(suma_importes)} vs. total impreso{" "}
                  {soles(total_declarado ?? 0)}
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] font-bold tracking-[0.2em] text-brand-50/80 uppercase">
                  Diferencia total
                </p>
                <p className="mt-1 text-4xl font-black tracking-tight tabular-nums sm:text-5xl">
                  {solesConSigno(diferencia_total ?? 0)}
                </p>
                <p className="mt-1.5 text-xs text-brand-50/85">
                  El total impreso coincide con la suma, pero hay filas mal calculadas. Revisa el detalle abajo.
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {/* ---------- DETALLE DE ERRORES ---------- */}
      {!ok && (
        <section className="anim-fade-up rounded-[28px] border border-brand-200 bg-white p-5 shadow-[0_20px_50px_-30px_rgba(122,23,23,0.45)] sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-black tracking-tight text-brand-800">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs font-black text-white">
              !
            </span>
            ¿Dónde está el error?
          </h3>

          <ul className="mt-4 space-y-3">
            {filasMalas.map((fila) => (
              <FilaError key={fila.orden} fila={fila} />
            ))}

            {!total_ok && (
              <li className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-brand-900">Suma final del documento</p>
                  <span className="rounded-full bg-brand-600 px-3 py-1 text-xs font-black text-white">
                    {diferencia_total === null ? "Sin total impreso" : textoDiferencia(diferencia_total)}
                  </span>
                </div>
                {total_declarado === null ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                    No se encontró el total impreso en el documento, así que no se pudo comprobar la suma final.
                    Revisa que la última página se vea completa.
                  </p>
                ) : (
                  <>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                      La suma de los {filas.length} importes da{" "}
                      <strong className="font-bold text-ink">{soles(suma_importes)}</strong>, pero el total impreso
                      dice <strong className="font-bold text-ink">{soles(total_declarado)}</strong>.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-cream-200">
                        <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">
                          Suma de todos los ítems
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-black text-ink">{soles(suma_importes)}</p>
                      </div>
                      <div className="rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-brand-200">
                        <p className="text-[11px] font-bold tracking-wider text-brand-700 uppercase">
                          Total impreso en el documento
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-black text-brand-700">
                          {soles(total_declarado)}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </li>
            )}
          </ul>

          {filasMalas.length > 0 && total_ok && (
            <p className="mt-4 rounded-xl bg-cream-100 px-4 py-3 text-xs leading-relaxed text-ink-soft">
              Dato: la suma de los importes impresos coincide con el total del documento. Aun así, hay filas cuyo
              importe no es igual a cantidad × precio unitario.
            </p>
          )}
        </section>
      )}

      {/* ---------- TARJETAS DE TOTALES ---------- */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-cream-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">Subtotal declarado</p>
          <p className="mt-1 font-mono text-lg font-black text-ink tabular-nums sm:text-xl">
            {subtotal_declarado === null ? "—" : soles(subtotal_declarado)}
          </p>
        </div>
        <div className="rounded-2xl border border-cream-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold tracking-wider text-ink-soft uppercase">IGV declarado</p>
          <p className="mt-1 font-mono text-lg font-black text-ink tabular-nums sm:text-xl">
            {igv_declarado === null ? "—" : soles(igv_declarado)}
          </p>
        </div>
        <div
          className={[
            "rounded-2xl border p-4 shadow-sm",
            total_ok ? "border-cream-200 bg-white" : "border-brand-300 bg-brand-50",
          ].join(" ")}
        >
          <p
            className={[
              "text-[11px] font-bold tracking-wider uppercase",
              total_ok ? "text-ink-soft" : "text-brand-700",
            ].join(" ")}
          >
            Total declarado
          </p>
          <p
            className={[
              "mt-1 font-mono text-lg font-black tabular-nums sm:text-xl",
              total_ok ? "text-ink" : "text-brand-700",
            ].join(" ")}
          >
            {total_declarado === null ? "No aparece" : soles(total_declarado)}
          </p>
        </div>
        <div
          className={[
            "rounded-2xl border p-4 shadow-sm",
            total_ok ? "border-emerald-200 bg-emerald-50" : "border-brand-300 bg-brand-50",
          ].join(" ")}
        >
          <p
            className={[
              "text-[11px] font-bold tracking-wider uppercase",
              total_ok ? "text-emerald-700" : "text-brand-700",
            ].join(" ")}
          >
            Suma de los ítems
          </p>
          <p
            className={[
              "mt-1 font-mono text-lg font-black tabular-nums sm:text-xl",
              total_ok ? "text-emerald-700" : "text-brand-700",
            ].join(" ")}
          >
            {soles(suma_importes)}
          </p>
        </div>
      </section>

      {/* ---------- TABLA RESUMEN ---------- */}
      <section className="overflow-hidden rounded-[28px] border border-cream-200 bg-white shadow-[0_20px_50px_-30px_rgba(122,23,23,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-200 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-base font-black tracking-tight text-ink">Detalle de ítems extraídos</h3>
            <p className="mt-0.5 text-xs text-ink-soft">
              {filas.length} {filas.length === 1 ? "fila" : "filas"} en total
              {numero_documento ? ` · Documento ${numero_documento}` : ""}
            </p>
          </div>
          <span
            className={[
              "rounded-full px-3 py-1 text-xs font-bold",
              filas_ok ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-brand-50 text-brand-700 ring-1 ring-brand-200",
            ].join(" ")}
          >
            {filasMalas.length === 0
              ? "Todas las filas cuadran"
              : `${filasMalas.length} ${filasMalas.length === 1 ? "fila con error" : "filas con error"}`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-cream-100 text-[11px] font-bold tracking-wider text-ink-soft uppercase">
                <th className="px-4 py-3 sm:pl-6">#</th>
                <th className="px-3 py-3">Código</th>
                <th className="px-3 py-3">Descripción</th>
                <th className="px-3 py-3 text-right">Cant.</th>
                <th className="px-3 py-3 text-right">P. Unit.</th>
                <th className="px-3 py-3 text-right">Importe</th>
                <th className="px-4 py-3 sm:pr-6">Verificación</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => (
                <tr
                  key={fila.orden}
                  className={[
                    "border-t border-cream-200 align-top transition-colors",
                    fila.ok ? "hover:bg-cream-50" : "bg-brand-50/80 hover:bg-brand-100/60",
                  ].join(" ")}
                >
                  <td
                    className={[
                      "px-4 py-3 font-mono text-xs font-bold sm:pl-6",
                      fila.ok ? "text-ink-soft" : "border-l-4 border-brand-600 pl-3 text-brand-700",
                    ].join(" ")}
                  >
                    {fila.item !== null ? numero(fila.item) : fila.orden}
                  </td>
                  <td
                    className={[
                      "px-3 py-3 font-mono text-xs whitespace-nowrap",
                      fila.ok ? "text-ink-soft" : "font-bold text-brand-800",
                    ].join(" ")}
                  >
                    {fila.codigo || <span className="text-ink-soft/60">—</span>}
                  </td>
                  <td
                    className={[
                      "max-w-[220px] px-3 py-3 leading-snug",
                      fila.ok ? "text-ink" : "font-semibold text-brand-900",
                    ].join(" ")}
                  >
                    {fila.descripcion || <span className="text-ink-soft/60">Sin descripción</span>}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{numero(fila.cantidad)}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {soles(fila.precio_unitario)}
                  </td>
                  <td
                    className={[
                      "px-3 py-3 text-right font-mono font-bold tabular-nums",
                      fila.ok ? "text-ink" : "text-brand-700",
                    ].join(" ")}
                  >
                    {soles(fila.importe_declarado)}
                  </td>
                  <td className="px-4 py-3 sm:pr-6">
                    {fila.ok ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                          ✓ Cuadra
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-ink-soft">
                          {numero(fila.cantidad)} × {soles(fila.precio_unitario)} = {soles(fila.importe_calculado)}
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">
                          ✗ No cuadra · {solesConSigno(fila.diferencia)}
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-brand-700">
                          Calculado: {numero(fila.cantidad)} × {soles(fila.precio_unitario)} ={" "}
                          {soles(fila.importe_calculado)}
                        </p>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-cream-300 bg-cream-50 text-sm">
              <tr>
                <td colSpan={5} className="px-4 py-2.5 font-semibold text-ink-soft sm:pl-6">
                  Suma de importes declarados ({filas.length} {filas.length === 1 ? "ítem" : "ítems"})
                </td>
                <td colSpan={2} className="px-4 py-2.5 font-mono font-black text-ink tabular-nums sm:pr-6">
                  {soles(suma_importes)}
                </td>
              </tr>
              <tr className="border-t border-cream-200">
                <td colSpan={5} className="px-4 py-2.5 font-semibold text-ink-soft sm:pl-6">
                  Total declarado en el documento
                </td>
                <td
                  colSpan={2}
                  className={[
                    "px-4 py-2.5 font-mono font-black tabular-nums sm:pr-6",
                    total_ok ? "text-ink" : "text-brand-700",
                  ].join(" ")}
                >
                  {total_declarado === null ? "No aparece" : soles(total_declarado)}
                </td>
              </tr>
              <tr
                className={[
                  "border-t",
                  total_ok ? "border-cream-200 bg-emerald-50/70" : "border-brand-200 bg-brand-50",
                ].join(" ")}
              >
                <td
                  colSpan={5}
                  className={[
                    "px-4 py-3 font-black sm:pl-6",
                    total_ok ? "text-emerald-800" : "text-brand-800",
                  ].join(" ")}
                >
                  Diferencia (total del documento − suma de ítems)
                </td>
                <td
                  colSpan={2}
                  className={[
                    "px-4 py-3 font-mono text-base font-black tabular-nums sm:pr-6",
                    total_ok ? "text-emerald-700" : "text-brand-700",
                  ].join(" ")}
                >
                  {diferencia_total === null ? "—" : solesConSigno(diferencia_total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="border-t border-cream-200 px-5 py-3 text-[11px] leading-relaxed text-ink-soft sm:hidden">
          Desliza la tabla hacia la izquierda para ver todas las columnas.
        </p>
        <p className="hidden border-t border-cream-200 px-6 py-3 text-[11px] leading-relaxed text-ink-soft sm:block">
          El importe declarado es el que aparece impreso en el documento. La columna «Verificación» muestra el
          cálculo cantidad × precio unitario hecho por la app (no por la IA). Tolerancia: S/ 0.02 por fila y en la
          suma final.
        </p>
      </section>
    </div>
  );
}
