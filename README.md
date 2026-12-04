# Pizarra Anemática

Presentación y pizarra para clase, con interfaz de videojuego, lápiz para tablet, graficadora animada y salas en vivo.
Autor: Jesus Morelos Lozada.

## Qué hace

- **Láminas** de portada, texto con fórmulas en LaTeX (MathJax), gráfica y pizarrón.
- **Fondos para escribir:** blanco, renglones, cuadrícula u oscuro.
- **Lápiz** con presión, resaltador, borrador por trazo, deshacer y modo «solo stylus» (la palma no escribe).
- **Graficadora:** escribe `x^3 - 2x`, `3sin(2x)`, `e^-x`... Las curvas se dibujan animadas y tienen modos Recorrido, Tangente y Área. Se mueve arrastrando y con zoom.
- **Salas en vivo:** el profe crea una sala con código de 4 caracteres; los alumnos entran sin cuenta desde el celular o la tablet, siguen la lámina del profe y ven lo que escriben los demás mientras lo escriben. El profe puede pausar la escritura de los alumnos.
- **Armar desde tu teoría:** con formato sencillo, copiando un prompt para Claude e importando el JSON que te devuelve, o con tu propia IA (Worker).

## Archivos

- `index.html`, `estilos.css`, `pizarra.js`: la aplicación.
- `config.js`: configuración de Firebase (mismo proyecto que *La apuesta de confianza*) y la dirección del Worker.
- `database.rules.json`: reglas de la Realtime Database. **Incluye las de `partidas`** del juego, para no romperlo.
- `worker.js`: Worker de Cloudflare opcional para «Armar con IA».

## Puesta en marcha

1. **Reglas de Firebase.** En la consola de Firebase, proyecto *Pensamiento Critico* → Realtime Database → Reglas: reemplaza todo por el contenido de `database.rules.json` y publica. (El inicio de sesión anónimo ya está activado por el juego.)
2. **GitHub Pages.** En este repo: Settings → Pages → *Deploy from a branch* → `main` / raíz. Queda en `https://jesus-ml.github.io/pizarra-anematica/`.
3. **Dar clase.** Abre la página en el dispositivo con el que vas a presentar y toca **Crear sala**. Comparte el código o el enlace (Menú → En vivo → Copiar enlace).

> El control de la sala queda en el navegador que la creó (sesión anónima). Si cambias de dispositivo, crea una sala nueva.

## Armar con IA sin servidor

Menú → Armar presentación → pega tu teoría → **Copiar prompt para Claude** → pégalo en Claude → copia el JSON de la respuesta → pégalo en el cuadro → **Importar JSON**.

## Armar con IA con tu propio Worker (opcional)

1. Crea una cuenta en Cloudflare → Workers → crea un Worker y pega `worker.js`.
2. En *Settings → Variables*, agrega el secreto `ANTHROPIC_API_KEY` con tu llave de la API de Anthropic.
3. Copia la dirección del Worker en `IA_URL` dentro de `config.js`.
4. Pon un límite de gasto en la consola de Anthropic: el Worker solo acepta peticiones de tu página, pero el origen se puede falsificar desde fuera de un navegador.

Nunca pongas la llave de la API en `config.js` ni en ningún archivo del repo.

## Teclas

Flechas para avanzar, `P` lápiz, `H` resaltador, `E` borrador, `V` mano, `M` o `Esc` menú, `Ctrl+Z` deshacer.
