import type {
  ExtraccionDocumento,
  FilaVerificada,
  ItemExtraido,
  ResultadoVerificacion,
} from "./types";

/** Tolerancia permitida: 2 céntimos (S/ 0.02). */
export const TOLERANCIA_CENTIMOS = 2;

function aCentimos(valor: number): number {
  return Math.round(valor * 100);
}

function aNumero(valor: unknown, porDefecto: number | null): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  if (typeof valor === "string") {
    // Acepta "S/ 1,234.50", "12,5" o "12.5"
    const limpio = valor
      .replace(/[^\d.,-]/g, "")
      .replace(/,(?=\d{3}(\D|$))/g, "")
      .replace(",", ".");
    if (limpio !== "" && Number.isFinite(Number(limpio))) return Number(limpio);
  }
  return porDefecto;
}

function aTexto(valor: unknown): string {
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return "";
}

/**
 * Convierte la respuesta cruda de la IA en una extracción limpia y segura.
 * Así la verificación matemática nunca recibe tipos inesperados.
 */
export function normalizarExtraccion(raw: unknown): ExtraccionDocumento {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const itemsRaw = Array.isArray(obj.items) ? obj.items : [];

  const items: ItemExtraido[] = [];
  for (const filaRaw of itemsRaw) {
    if (!filaRaw || typeof filaRaw !== "object") continue;
    const fila = filaRaw as Record<string, unknown>;

    const cantidad = aNumero(fila.cantidad, null);
    const precio = aNumero(fila.precio_unitario, null);
    const importe = aNumero(fila.importe_declarado, null);

    // Una fila sin cantidad, precio o importe no se puede verificar.
    if (cantidad === null || precio === null || importe === null) continue;

    items.push({
      item: aNumero(fila.item, null),
      codigo: aTexto(fila.codigo),
      descripcion: aTexto(fila.descripcion),
      cantidad,
      precio_unitario: precio,
      importe_declarado: importe,
    });
  }

  const numero = aTexto(obj.numero_documento);

  return {
    numero_documento: numero === "" ? null : numero,
    items,
    subtotal_declarado: aNumero(obj.subtotal_declarado, null),
    igv_declarado: aNumero(obj.igv_declarado, null),
    total_declarado: aNumero(obj.total_declarado, null),
  };
}

/**
 * Verificación matemática exacta (en céntimos, sin errores de coma flotante).
 * No usa la IA para calcular nada.
 */
export function verificarDocumento(doc: ExtraccionDocumento): ResultadoVerificacion {
  const filas: FilaVerificada[] = doc.items.map((it, indice) => {
    const calculadoC = Math.round(it.cantidad * it.precio_unitario * 100);
    const declaradoC = aCentimos(it.importe_declarado);
    const diferenciaC = declaradoC - calculadoC;

    return {
      ...it,
      orden: indice + 1,
      importe_calculado: calculadoC / 100,
      diferencia: diferenciaC / 100,
      ok: Math.abs(diferenciaC) <= TOLERANCIA_CENTIMOS,
    };
  });

  const sumaC = filas.reduce((total, f) => total + aCentimos(f.importe_declarado), 0);
  const totalC = doc.total_declarado === null ? null : aCentimos(doc.total_declarado);
  const diferenciaTotalC = totalC === null ? null : totalC - sumaC;

  const filasOk = filas.length > 0 && filas.every((f) => f.ok);
  const totalOk = diferenciaTotalC !== null && Math.abs(diferenciaTotalC) <= TOLERANCIA_CENTIMOS;

  return {
    ok: filasOk && totalOk,
    filas_ok: filasOk,
    total_ok: totalOk,
    numero_documento: doc.numero_documento,
    filas,
    suma_importes: sumaC / 100,
    subtotal_declarado: doc.subtotal_declarado,
    igv_declarado: doc.igv_declarado,
    total_declarado: doc.total_declarado,
    diferencia_total: diferenciaTotalC === null ? null : diferenciaTotalC / 100,
  };
}
