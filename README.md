# Cuadra · Verificador de cotizaciones y facturas

Aplicación web sencilla y responsiva (celular y PC) para verificar cotizaciones y facturas de compra en soles (S/). Subes una o varias fotos (JPG/PNG) o PDFs de un mismo pedido y la app revisa, fila por fila y en la suma total, si los importes cuadran.

Hecha con Next.js (App Router), TypeScript y Tailwind CSS. Sin login y sin base de datos.

## Cómo funciona

1. Subes o arrastras una o varias páginas (JPG, PNG o PDF), las ordenas igual que en el papel y tocas **Verificar Cotización**.
2. En el navegador, las fotos se reducen y convierten a JPEG para pesar menos. El total enviado no debe superar 4 MB.
3. La ruta `POST /api/verificar` envía los archivos a Google Gemini (SDK `@google/genai`) con salida estructurada (JSON Schema) para extraer:
   - `numero_documento` (si aparece)
   - `items[]`: `item`, `codigo`, `descripcion`, `cantidad`, `precio_unitario`, `importe_declarado`
   - `subtotal_declarado`, `igv_declarado`, `total_declarado`
4. La verificación matemática se hace en TypeScript (`lib/verificar.ts`), no con la IA:
   - **Por fila:** `Math.round(cantidad * precio_unitario * 100) / 100` debe coincidir con `importe_declarado` (tolerancia S/ 0.02).
   - **Suma total:** suma de todos los `importe_declarado` de todas las páginas contra `total_declarado` (tolerancia S/ 0.02).
5. La pantalla de resultados muestra:
   - Banner verde **✅ TODO CUADRA PERFECTO** con el Total Verificado en soles, o
   - Banner rojo **❌ ERROR DETECTADO** con la diferencia exacta en soles (de más o de menos) y las filas o la suma final que fallan resaltadas en rojo.
   - Tarjetas de totales y una tabla resumen con todos los ítems extraídos.

## Reglas de extracción

- La cantidad es solo el número principal antes de PAQ/CJA/DPS/SCO/UND, etc. (`"12.0 PAQ X12"` → `12`). No se multiplica por el contenido de la unidad.
- Se transcriben los importes tal como están impresos. La IA no corrige ni recalcula nada.
- Los PDFs e imágenes se envían en el orden elegido en la vista previa, como un solo documento continuo.

## Configuración local

```bash
npm install
```

Crea `.env.local` (mira `.env.example`):

```bash
GEMINI_API_KEY=tu_clave_de_gemini
```

Consigue una clave gratis en https://aistudio.google.com/apikey

```bash
npm run dev
```

Abre http://localhost:3000

## Despliegue en Vercel

1. Entra a https://vercel.com/new e importa tu repositorio `cotizacion-calculo` de GitHub.
2. En **Environment Variables** agrega `GEMINI_API_KEY` con tu clave de Gemini (y marca Production, Preview y Development). Opcional: `GEMINI_MODEL` para forzar un modelo.
3. Toca **Deploy**. No subas `.env.local` a GitHub.

La función tiene un límite de 60 s de espera a Gemini y el navegador corta a los 70 s, así que nunca se queda colgada. Si todos los modelos están saturados, la app muestra un aviso para reintentar.

## Modelos

El modelo principal es `gemini-3.1-flash-lite`. La app consulta dos modelos a la vez (`gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-flash-latest`), rota entre ellos si uno está saturado o no existe y usa la primera respuesta correcta. Hace hasta 12 intentos con un límite total de 60 segundos. Puedes fijar otro modelo con la variable `GEMINI_MODEL`.

## Límites conocidos

- Máximo 4 MB por envío (límite del cuerpo de una función serverless en Vercel). Para pedidos muy pesados, sube menos páginas por vez o usa PDFs más livianos.
- Máximo 15 archivos por envío.
- La calidad de la extracción depende de que las fotos sean nítidas y muestren la tabla completa. Revisa siempre la tabla de resultados contra tu documento.
- Los archivos se envían a la API de Gemini para el análisis y no se guardan en el servidor.
