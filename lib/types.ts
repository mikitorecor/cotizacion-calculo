export type ItemExtraido = {
  /** Número de orden de la fila (puede no existir). */
  item: number | null;
  codigo: string;
  descripcion: string;
  /** Solo el número principal antes de PAQ/CJA/DPS/SCO, etc. */
  cantidad: number;
  precio_unitario: number;
  importe_declarado: number;
};

export type ExtraccionDocumento = {
  numero_documento: string | null;
  items: ItemExtraido[];
  subtotal_declarado: number | null;
  igv_declarado: number | null;
  total_declarado: number | null;
};

export type FilaVerificada = ItemExtraido & {
  /** Posición global de la fila en todo el documento (empieza en 1). */
  orden: number;
  /** Math.round(cantidad * precio_unitario * 100) / 100 */
  importe_calculado: number;
  /** importe_declarado - importe_calculado (positivo = cobran de más) */
  diferencia: number;
  ok: boolean;
};

export type ResultadoVerificacion = {
  ok: boolean;
  filas_ok: boolean;
  total_ok: boolean;
  numero_documento: string | null;
  filas: FilaVerificada[];
  /** Suma exacta (en céntimos) de los importes declarados de todas las filas. */
  suma_importes: number;
  subtotal_declarado: number | null;
  igv_declarado: number | null;
  total_declarado: number | null;
  /** total_declarado - suma_importes (positivo = cobran de más) */
  diferencia_total: number | null;
};
