import { GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { normalizarExtraccion, verificarDocumento } from "@/lib/verificar";

export const maxDuration = 120;

/** Modelo pedido. Si Google lo retira o satura, se usan los modelos vigentes. */
const MODELO_PREFERIDO = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const MODELOS_RESERVA = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.6-flash",
  "gemini-flash-latest",
];
/** Recuerda el último modelo que funcionó para no repetir el error 404. */
let modeloActivo: string | null = null;

const ERROR_MODELO_NO_DISPONIBLE = /404|NOT_FOUND|no longer available|not found/i;
const ERROR_TEMPORAL = /429|RESOURCE_EXHAUSTED|quota|503|UNAVAILABLE|high demand|overloaded|500|INTERNAL/i;

/** Cuántos modelos se consultan a la vez. */
const MAX_CONCURRENTES = 2;
/** Máximo de intentos por clic antes de rendirse. */
const MAX_INTENTOS = 12;
const LIMITE_TOTAL_MS = 60_000;
const ERROR_CLAVE = /API key|PERMISSION_DENIED|UNAUTHENTICATED|401|403/i;

/**
 * Pide el análisis a Gemini probando varios modelos a la vez y rotándolos.
 * Devuelve la primera respuesta correcta. Si un modelo está saturado (503) o
 * no existe (404), otro intento con otro modelo sigue en marcha.
 */
function generarConGemini(
  ai: GoogleGenAI,
  partes: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
): Promise<GenerateContentResponse> {
  const candidatos = [
    ...new Set(
      [modeloActivo, MODELO_PREFERIDO, ...MODELOS_RESERVA].filter((m): m is string => Boolean(m)),
    ),
  ];

  return new Promise<GenerateContentResponse>((resolve, reject) => {
    let turno = 0;
    let activos = 0;
    let terminado = false;
    let ultimoError: unknown;
    const temporizadores: ReturnType<typeof setTimeout>[] = [];

    const finalizar = () => {
      terminado = true;
      temporizadores.forEach(clearTimeout);
      temporizadores.length = 0;
    };

    temporizadores.push(
      setTimeout(() => {
        if (terminado) return;
        finalizar();
        reject(ultimoError ?? new Error("Tiempo de espera agotado al consultar Gemini."));
      }, LIMITE_TOTAL_MS),
    );

    /** Lanza intentos mientras haya cupo y queden intentos disponibles. */
    const bombear = () => {
      if (terminado) return;
      if (turno >= MAX_INTENTOS) {
        if (activos === 0) {
          finalizar();
          reject(ultimoError ?? new Error("Ningún modelo de Gemini respondió."));
        }
        return;
      }

      while (activos < MAX_CONCURRENTES && turno < MAX_INTENTOS) {
        const modelo = candidatos[turno % candidatos.length];
        turno++;
        activos++;

        ai.models
          .generateContent({
            model: modelo,
            contents: [{ role: "user", parts: partes }],
            config: {
              responseMimeType: "application/json",
              responseJsonSchema: ESQUEMA,
              temperature: 0,
            },
          })
          .then((respuesta) => {
            activos--;
            if (terminado) return;
            modeloActivo = modelo;
            finalizar();
            resolve(respuesta);
          })
          .catch((error: unknown) => {
            activos--;
            ultimoError = error;
            const mensaje = error instanceof Error ? error.message : String(error);
            console.warn(`[api/verificar] Modelo ${modelo} falló: ${mensaje.slice(0, 120)}`);
            if (terminado) return;
            if (ERROR_CLAVE.test(mensaje)) {
              finalizar();
              reject(error);
              return;
            }
            // Saturado, no disponible o tiempo agotado: prueba con el siguiente modelo.
            bombear();
          });
      }
    };

    bombear();
  });
}
const MAX_ARCHIVOS = 15;
/** Límite total del cuerpo para funcionar también en Vercel (~4.5 MB). */
const MAX_BYTES_TOTAL = 4 * 1024 * 1024;
const TIPOS_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

const PROMPT = `Eres un asistente contable experto en documentos de compra peruanos (cotizaciones, órdenes de compra, facturas y boletas).

Recibirás, EN ORDEN, una o varias páginas o fotos que pertenecen a UN MISMO documento o pedido continuo. Extrae TODOS los ítems de todas las páginas, en el orden en que aparecen.

Reglas obligatorias:
1. numero_documento: número o código del documento (ejemplo: "COT-00123", "F001-0004567", "OC 458"). Si no aparece, usa null.
2. items: una entrada por cada fila de producto o servicio de la tabla. Ignora encabezados, subtotales, IGV, totales, notas, firmas y filas vacías.
   - item: número de orden de la fila si aparece. Si no aparece, usa null.
   - codigo: código del producto si aparece. Si no aparece, usa "".
   - descripcion: descripción del producto tal como está impresa.
   - cantidad: SOLO el número principal de la cantidad, antes de la unidad (PAQ, CJA, DPS, SCO, UND, KG, etc.). No multipliques por el contenido de la unidad. Ejemplos: "12.0 PAQ X12" -> 12; "3 CJA" -> 3; "2.5 KG" -> 2.5; "100 UND" -> 100.
   - precio_unitario: precio unitario impreso en la fila, como número sin símbolo de moneda (ejemplo: 10.5).
   - importe_declarado: importe o valor total impreso en la fila, como número sin símbolo de moneda. Transcribe EXACTAMENTE lo impreso, aunque parezca incorrecto. NO lo recalcules.
3. subtotal_declarado, igv_declarado, total_declarado: importes impresos en el documento, como números sin símbolo de moneda. Si hay varias páginas, toma los del resumen final. Si alguno no aparece impreso, usa null. NO calcules ni deduzcas importes que no estén impresos.
4. Usa punto decimal y números JSON (ejemplo: 1234.5). No uses separadores de miles ni símbolos de moneda.
5. Si el documento tiene errores aritméticos, NO los corrijas: transcribe los valores impresos.
6. Si el documento tiene ítems repetidos en varias páginas, inclúyelos todos.`;

const ESQUEMA = {
  type: "object",
  properties: {
    numero_documento: {
      type: ["string", "null"],
      description: "Número o código del documento, o null si no aparece.",
    },
    items: {
      type: "array",
      description: "Todas las filas de productos o servicios de todas las páginas, en orden.",
      items: {
        type: "object",
        properties: {
          item: { type: ["number", "null"], description: "Número de orden de la fila o null." },
          codigo: { type: "string", description: "Código del producto o cadena vacía." },
          descripcion: { type: "string", description: "Descripción tal como aparece impresa." },
          cantidad: {
            type: "number",
            description: "Solo el número principal antes de PAQ/CJA/DPS/SCO, etc.",
          },
          precio_unitario: { type: "number", description: "Precio unitario impreso." },
          importe_declarado: { type: "number", description: "Importe impreso en la fila, sin recalcular." },
        },
        required: ["item", "codigo", "descripcion", "cantidad", "precio_unitario", "importe_declarado"],
        additionalProperties: false,
      },
    },
    subtotal_declarado: { type: ["number", "null"], description: "Subtotal impreso o null." },
    igv_declarado: { type: ["number", "null"], description: "IGV impreso o null." },
    total_declarado: { type: ["number", "null"], description: "Total impreso o null." },
  },
  required: [
    "numero_documento",
    "items",
    "subtotal_declarado",
    "igv_declarado",
    "total_declarado",
  ],
  additionalProperties: false,
};

function errorJson(mensaje: string, status: number) {
  return Response.json({ error: mensaje }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return errorJson(
      "Falta configurar GEMINI_API_KEY en el servidor (.env.local o variables de entorno).",
      500,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorJson("No se pudo leer el formulario con los archivos.", 400);
  }

  const archivos = form.getAll("archivos").filter((a): a is File => a instanceof File && a.size > 0);

  if (archivos.length === 0) {
    return errorJson("Sube al menos una imagen o PDF.", 400);
  }
  if (archivos.length > MAX_ARCHIVOS) {
    return errorJson(`Puedes subir como máximo ${MAX_ARCHIVOS} archivos por pedido.`, 400);
  }

  let bytesTotales = 0;
  for (const archivo of archivos) {
    if (!TIPOS_PERMITIDOS.has(archivo.type)) {
      return errorJson(
        `Tipo de archivo no permitido: "${archivo.name}". Usa JPG, PNG o PDF.`,
        415,
      );
    }
    bytesTotales += archivo.size;
  }
  if (bytesTotales > MAX_BYTES_TOTAL) {
    return errorJson(
      "Los archivos pesan demasiado en total (máximo 4 MB). Usa menos páginas o fotos de menor tamaño.",
      413,
    );
  }

  const partesArchivo = await Promise.all(
    archivos.map(async (archivo) => {
      const bytes = Buffer.from(await archivo.arrayBuffer());
      return {
        inlineData: {
          mimeType: archivo.type,
          data: bytes.toString("base64"),
        },
      };
    }),
  );

  try {
    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      // Deja que una respuesta lenta termine; el corte real es LIMITE_TOTAL_MS.
      httpOptions: { timeout: 45_000 },
    });
    const respuesta = await generarConGemini(ai, [{ text: PROMPT }, ...partesArchivo]);

    const texto = respuesta.text;
    if (!texto) {
      return errorJson("La IA no devolvió ninguna respuesta. Intenta con fotos más claras.", 502);
    }

    let crudo: unknown;
    try {
      crudo = JSON.parse(texto);
    } catch {
      return errorJson("La IA devolvió una respuesta que no se pudo interpretar.", 502);
    }

    const extraccion = normalizarExtraccion(crudo);
    if (extraccion.items.length === 0) {
      return errorJson(
        "No se encontraron ítems legibles en los archivos. Revisa que las fotos sean nítidas y muestren la tabla completa.",
        422,
      );
    }

    const resultado = verificarDocumento(extraccion);
    return Response.json({ resultado });
  } catch (error) {
    console.error("[api/verificar]", error);
    const mensaje = error instanceof Error ? error.message : "";
    if (/API key|PERMISSION_DENIED|UNAUTHENTICATED|401|403/i.test(mensaje)) {
      return errorJson("La clave GEMINI_API_KEY no es válida o no tiene permiso para este modelo.", 502);
    }
    if (ERROR_MODELO_NO_DISPONIBLE.test(mensaje)) {
      return errorJson(
        "Ningún modelo de Gemini está disponible para esta clave. Revisa la clave o el modelo configurado.",
        502,
      );
    }
    if (ERROR_TEMPORAL.test(mensaje)) {
      return errorJson(
        "La IA de Gemini está saturada o alcanzó su límite de uso. Espera unos segundos e intenta de nuevo.",
        503,
      );
    }
    return errorJson("No se pudo contactar con la IA para analizar los archivos. Intenta de nuevo.", 502);
  }
}
