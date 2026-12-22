# CV en 3D · ralvye

Página personal de Rodrigo Alvear Yévenes con forma de juego de conducción:
manejas un auto por una pista de carreras nocturna, con pasto a los costados,
y al pasar por cada icono del suelo se abre una sección del CV.

Demo local: abrir `web/index.html` con cualquier servidor estático (por ejemplo `npx serve web`).

## Controles

- **Teclado:** flechas o `W A S D` para acelerar, frenar/retroceder y girar.
- **Celular:** joystick táctil. Toca y arrastra en cualquier parte de la pantalla: el auto acelera y gira hacia donde se mueve el dedo; arrastrar hacia abajo frena y, parado, retrocede (reversa).
- **Barra inferior:** flechas `←` `→` y puntos para saltar directo a una sección.

## Estructura

```
cv-page/
├── INSTRUCCIONES.txt  Guía de uso
├── web/               Sitio compilado, listo para publicar
└── source/            Código fuente (Vite + Three.js)
    ├── index.html
    ├── public/        Archivos estáticos (cv.html, sitemap, robots, imágenes)
    └── src/
        ├── main.js    Escena 3D, física del auto, cámara y pista
        ├── content.js Textos del CV (aquí se edita el contenido)
        └── style.css  Tarjeta, barra de navegación y joystick táctil
```

## Desarrollo

Requiere Node.js 18 o superior.

```bash
cd source
npm install
npm run dev       # servidor de desarrollo en http://localhost:5173
npm run build     # genera source/dist/
```

Para publicar, copia el contenido de `source/dist/` dentro de `web/`
(reemplazando los archivos anteriores).

## Modificar el contenido

Edita `source/src/content.js`. Cada entrada de `stations` es una sección
con `label`, `title`, `lead` y `blocks` (textos, listas, empleos o enlaces).
Cada entrada corresponde a un icono en el suelo, en el mismo orden.
Las redes sociales están en `socials` del mismo archivo.

## Universo CV (landing espacial)

Segunda landing, publicada en `web/universe/`: un viaje espacial controlado con el scroll
por cinco escenas (perfil, experiencia, habilidades, proyectos y contacto).

```bash
cd universe
npm install
npm run dev       # servidor de desarrollo
npm run build     # compila directamente en web/universe/
```

Toma los textos del CV desde `source/src/content.js`; los proyectos destacados y los
títulos de cada escena están en `universe/src/sections.js`.
Los enlaces a la pista de carreras y a `cv.html` funcionan en el sitio publicado, no en `npm run dev`.

## Créditos

Este proyecto usa assets de [folio-2025](https://github.com/brunosimon/folio-2025)
de Bruno Simon:

- `source/public/favicons/` (íconos de la pestaña)

El modelo del auto y sus matcaps (`source/public/vehicle/2019/` y
`source/public/vehicle/matcaps/`) provienen de [folio-2019](https://github.com/brunosimon/folio-2019)
de Bruno Simon, también bajo licencia MIT.

El código de la escena (`source/src/`) fue escrito para este proyecto, inspirado en el juego de Bruno.
