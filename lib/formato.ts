const formatoSoles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formatea un número como "S/ 1,234.56". */
export function soles(valor: number): string {
  return formatoSoles.format(valor);
}

/** Formatea un número con signo: "+S/ 4.00" o "-S/ 3.50". */
export function solesConSigno(valor: number): string {
  const signo = valor > 0 ? "+" : valor < 0 ? "-" : "";
  return `${signo}${soles(Math.abs(valor))}`;
}

export function numero(valor: number): string {
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 4 }).format(valor);
}

export function tamañoLegible(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
