# ralvye.com

Sitio personal de Rodrigo Alvear Yévenes, Ingeniero DevOps Senior, con dos juegos 3D.

| Ruta | Qué es | Código fuente |
| --- | --- | --- |
| `/` | **Universo CV**, la página principal: un viaje espacial controlado con el scroll | `universe/` |
| `/carreras/` | **Pista Turbo**: carrera contrarreloj con puntajes, combos y récord | `source/` |
| `/pipeline/` | **Pipeline Defender**: aplasta los bugs antes de que lleguen a producción | `pipeline-3d/` |
| `/cv.html` | CV en texto | `universe/public/cv.html` |

`/universe/` redirige a `/` para no romper enlaces antiguos.

## Desarrollo

Requiere Node.js 20.19 o superior. Cada carpeta es un proyecto Vite independiente:

```bash
cd universe        # o source, o pipeline-3d
npm install
npm run dev
```

En `npm run dev` los enlaces entre páginas no funcionan, porque cada proyecto corre solo.

## Publicar

`web/` es el sitio listo para servir. Cada proyecto compila directamente en su lugar:

```bash
cd universe    && npm run build   # web/ (página principal)
cd source      && npm run build   # web/carreras/
cd pipeline-3d && npm run build   # web/pipeline/
```

Para probar el sitio completo: `cd universe && npm run preview`.

## Modificar el contenido

- Textos detallados del CV: `universe/src/content.js`.
- Resúmenes de cada escena y tarjetas de proyectos: `universe/src/sections.js`.
- Cuerpos celestes: `universe/src/objects.js`.
- Puntajes de Pista Turbo: `source/src/game.js`.
- Reglas y puntajes de Pipeline Defender: `pipeline-3d/src/data/rules.js`.

## Créditos

- Texturas de `universe/public/textures/`: [Solar System Scope](https://www.solarsystemscope.com/textures/),
  licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Íconos de `universe/public/favicons/`: [folio-2025](https://github.com/brunosimon/folio-2025) de Bruno Simon.
- Modelo del auto y matcaps (`source/public/vehicle/`): [folio-2019](https://github.com/brunosimon/folio-2019)
  de Bruno Simon, licencia MIT.

El código de la pista (`source/src/`) fue escrito para este proyecto, inspirado en el juego de Bruno.
