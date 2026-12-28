# Metro de la Capital

Juego web sobre la gestión del Metro de una ciudad inspirada en Quito. Personas e instituciones ficticias; mezcla datos públicos con supuestos marcados. Una partida son doce meses y dura unos 25 minutos.

| Página | Qué es |
|---|---|
| `index.html` | **El juego** («Tinta viva»): mandato continuo de 12 meses |
| `prueba.html` | Prueba del motor de tinta con una sola decisión y los controles de línea, punto y sombra |
| `catalogo.html` | Taller de modelos: ajustar cada modelo 3D y guardar los ajustes |
| `clasico.html` | La versión anterior (prototipo v0.9 sobre la ciudad 3D), para consultar |

## Cómo está hecho

**Three.js** para la ciudad, **TypeScript** y **Vite**. El juego nuevo vive en `src/juego/` y separa las reglas del dibujo:

| Archivo | Qué hay |
|---|---|
| `modelo.ts` | Las reglas: dinero, gente, trenes, repuestos, fallas, votación. Sin dibujo y con semilla, así una partida guardada sigue igual |
| `guion.ts` | Personajes, los 20 casos con sus dos respuestas, vecinos, titulares y finales |
| `mesa.ts` | Qué se puede hacer en cada lugar y qué sugiere la gente |
| `textos.ts` | Las palabras del juego: botones, metas, guía |
| `ciudad.ts` | La ciudad en tinta, arriba y bajo tierra, y todo lo que el juego le pide (arreglar, dañar, noche, lluvia, foto) |
| `abajo.ts`, `averias.ts`, `retratos.ts` | Andenes, taller, bodega y control; los problemas de cada estación; las caras |
| `tablero.ts`, `tira.ts`, `paginas.ts` | El tablero de arriba, la tira de abajo y las páginas (periódico, votación, final, hemeroteca) |
| `main.ts` | La historia de cada mes, de principio a fin |
| `partida.ts`, `sonido.ts` | Guardado en el navegador y sonidos hechos por código |

El motor de dibujo está en `src/ink/` (tinta, personas con esqueleto, buses, grúas, palomas) y el trazado de la ciudad en `src/world/`.

### Tres reglas que conviene no romper

1. **Tres tintas.** Azul es la ciudad, amarillo es lo que funciona y rojo es solo lo que espera tu firma.
2. **Tres voces.** La tira es la gente, el periódico son los medios y el sello eres tú.
3. **Se decide en la ciudad.** Nada de ventanas grandes para firmar: la cámara va al lugar y las opciones salen abajo.

### Equilibrio

`tests/balance.test.ts` juega miles de años enteros: recortar el mantenimiento nunca gana, no hacer nada pierde, y hacer caso a lo que pide la gente gana casi siempre si además respondes bien los casos. Si cambias un número en `modelo.ts`, corre `npm test`.

## Comandos

```bash
npm install      # una vez
npm run dev      # abre el juego en el navegador con recarga automática
npm test         # pruebas
npm run build    # genera la carpeta dist/ para publicar
```

## Publicación

Cada cambio en la rama `main` se compila y se sube a Hostinger por FTP (`.github/workflows/deploy.yml`).
Hace falta configurar en GitHub los secretos `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` y la variable `FTP_DIR`.
