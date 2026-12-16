# Pizarra Anemática

Presentación y pizarra para clase, con estilo de nave espacial de caricatura (estrellas, mapa de la nave y astronautas originales de colores), lápiz para tablet, graficadora animada y salas en vivo.
Autor: Jesus Morelos Lozada.

## Qué hace

- **Láminas** de portada, texto con fórmulas en LaTeX (MathJax), gráfica y pizarrón.
- **Fondos para escribir:** blanco, renglones, cuadrícula u oscuro.
- **Tinta tipo app de notas** (perfect-freehand): pluma, bolígrafo, lápiz con grano y plumón; toca otra vez el lápiz para elegir. Usa la presión del stylus. Resaltador, borrador por trazo, deshacer y modo «solo stylus» (la palma no escribe).
- **Graficadora:** escribe `x^3 - 2x`, `3sin(2x)`, `e^-x`... Las curvas se dibujan animadas. Modos: Recorrido, Tangente, Secante → tangente (h tiende a 0), f '(x), Raíces y extremos, Área y sumas de Riemann. Usa la letra `a` como parámetro con deslizador (o anímalo con ▶ a). El botón ⤢ la pone a toda la lámina.
- **Pantalla completa** con el botón de la barra o la tecla F; en iPhone, agrégala a la pantalla de inicio. La barra flota: arrástrala desde los puntitos y se pega al borde que elijas (horizontal arriba o abajo, vertical a los lados). También se compacta.
- **Descargar notas:** botón Notas → Guardar como PDF, una página por lámina con todo lo escrito.
- **A prueba de palma:** mientras escribes con el stylus, los toques con la palma sobre los botones se ignoran; Limpiar, Salir y Reiniciar se mantienen presionados.
- **Si el profe se sale:** al volver a abrir el enlace en el mismo navegador entra solo a su sala. Desde otro dispositivo se recupera con el código y la **llave de profe** (Menú → En vivo).
- **Salas en vivo:** el profe crea una sala con código de 4 caracteres; los alumnos entran sin cuenta desde el celular o la tablet, siguen la lámina del profe y ven lo que escriben los demás mientras lo escriben. El profe puede pausar la escritura de los alumnos.
- **Mis cursos:** Menú → Mis cursos. Presentaciones ya hechas (por ahora Microeconomía LAE206, 5 sesiones). Cada lámina es la página del PDF de Beamer convertida a imagen, así que se ve igual que el PDF y se puede escribir encima. Al cargar una clase en una sala, los alumnos la ven al momento.
- **Armar desde tu teoría:** con formato sencillo, copiando un prompt para Claude e importando el JSON que te devuelve, o con tu propia IA (Worker).

## Archivos

- `index.html`, `estilos.css`, `pizarra.js`: la aplicación.
- `config.js`: configuración de Firebase (mismo proyecto que *La apuesta de confianza*) y la dirección del Worker.
- `database.rules.json`: reglas de la Realtime Database. **Incluye las de `partidas`** del juego y las de `practica` (quantix), para no romperlos, y las de `llaves`/`llavesUsadas` (nadie las puede leer).
- `manifest.json` e íconos: para instalarla en la pantalla de inicio en pantalla completa.
- `worker.js`: Worker de Cloudflare opcional para «Armar con IA».

## Agregar un curso a «Mis cursos»

1. Exporta cada página del PDF a WebP de 2560×1440 en `cursos/<curso>/<clase>/01.webp`, `02.webp`…
2. Agrega el curso y sus clases en `cursos/cursos.json` (título de cada lámina, ruta de la imagen y del PDF).
3. Solo se aceptan imágenes dentro de `cursos/`; máximo 40 láminas por clase.

## Puesta en marcha

1. **Reglas de Firebase.** En la consola de Firebase, proyecto *Pensamiento Critico* → Realtime Database → Reglas: reemplaza todo por el contenido de `database.rules.json` y publica. (El inicio de sesión anónimo ya está activado por el juego.)
2. **GitHub Pages.** En este repo: Settings → Pages → *Deploy from a branch* → `main` / raíz. Queda en `https://jesus-ml.github.io/pizarra-anematica/`.
3. **Dar clase.** Abre la página en el dispositivo con el que vas a presentar y toca **Crear sala**. Comparte el código o el enlace (Menú → En vivo → Copiar enlace).

> El control de la sala queda en el navegador que la creó. Para tomarlo desde otro dispositivo usa «Recuperar mi sala» con el código y la llave de profe.

## Armar con IA sin servidor

Menú → Armar presentación → **Subir PDF** (o pega tu teoría) → **Copiar prompt para Claude** → en Claude **adjunta el mismo PDF** y pega el prompt → copia el JSON de la respuesta → pégalo en el cuadro → **Importar JSON**.

Claude lee el PDF completo (fórmulas y figuras incluidas), escribe las fórmulas en LaTeX y dibuja las figuras que hagan falta como SVG (láminas `figure`, o una figura al lado del texto). Las figuras se limpian antes de mostrarse: sin scripts, eventos ni enlaces externos.

## Armar con IA con tu propio Worker (opcional)

1. Crea una cuenta en Cloudflare → Workers → crea un Worker y pega `worker.js`. Con el Worker, el botón **Armar con IA** manda el PDF completo a Claude y arma la presentación en un solo paso.
2. En *Settings → Variables*, agrega el secreto `ANTHROPIC_API_KEY` con tu llave de la API de Anthropic.
3. Copia la dirección del Worker en `IA_URL` dentro de `config.js`.
4. Pon un límite de gasto en la consola de Anthropic: el Worker solo acepta peticiones de tu página, pero el origen se puede falsificar desde fuera de un navegador.

Nunca pongas la llave de la API en `config.js` ni en ningún archivo del repo.

## Teclas

Flechas para avanzar, `P` lápiz, `H` resaltador, `E` borrador, `V` mano, `F` pantalla completa, `M` o `Esc` menú, `Ctrl+Z` deshacer.
