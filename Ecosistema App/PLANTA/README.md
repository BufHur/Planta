# PLANTA

Editor visual de plantas de cámara de El Mordisquito Films.

La primera versión es una aplicación web. Su arquitectura se mantendrá preparada
para evolucionar a una aplicación instalable y, posteriormente, a Android e iOS.

Consulta [ARCHITECTURE.md](./ARCHITECTURE.md) para ver la evolución prevista.

## Editor actual

- Lienzo infinito con cuadrícula métrica de 20 cm.
- Desplazamiento con botón central, herramienta Mover o `Espacio` y arrastre.
- Zoom bajo el cursor entre 10 % y 400 %.
- Cámaras, personajes y luces con controles directos sobre el lienzo.
- Muros fijos y móviles, rectos o curvos, con trazado continuo.
- Longitudes y grosores expresados en centímetros y metros.
- Guardado automático de objetos, posición y zoom.
- Proyectos JSON versionados y compatibles con la versión anterior.
- Exportación PNG ajustada a todo el contenido.

## Desarrollo

```powershell
npm.cmd install
npm.cmd run dev
```

## Abrir directamente

Abre `index.html` con doble clic. Este archivo contiene la versión compilada completa
y no necesita un servidor.

## Compilación

```powershell
npm.cmd run build
```
