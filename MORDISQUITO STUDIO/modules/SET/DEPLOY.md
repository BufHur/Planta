# Publicar SET en una web

Versión revisada: `0.1.0-beta.3`. Consulta `AUDITORIA-2026-09-09.md` y `VERIFICACION-2026-09-10.md` para conocer las pruebas y limitaciones.

## Hostinger

1. Crea un sitio independiente para un subdominio como `set.tudominio.com`, con alojamiento de archivos HTML. En hPanel, entra en Sitios web y en el panel del sitio correcto.
2. Abre el Administrador de archivos y la carpeta `public_html` de ese sitio.
3. Conserva una copia del archivo publicado anteriormente. Sube `dist/index.html` con el nombre `index.html`.
4. Abre `https://set.tudominio.com/` y comprueba que Enviar comentarios indica `0.1.0-beta.3`.
5. Crea una escena de prueba, importa una imagen, espera al guardado, recarga y verifica exportación PNG y JSON.

No sustituyas el índice de la web principal. También puede utilizarse una subcarpeta `public_html/set/index.html` de un alojamiento HTML o WordPress. El constructor de Hostinger no ofrece este Administrador de archivos: en ese caso usa un sitio HTML independiente para SET.

Guías oficiales consultadas el 9 de septiembre de 2026:
- [Administrador de archivos](https://www.hostinger.com/support/4548688-basic-actions-in-the-file-manager-in-hostinger/).
- [Subdominios](https://www.hostinger.com/support/1583405-how-to-create-and-delete-subdomains-in-hostinger/).

## Archivo que debes subir

Ejecuta:

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
```

Después sube este archivo al servidor:

```text
dist/index.html
```

Es un archivo autónomo: no necesita `node_modules`, `src`, base de datos ni un servidor de aplicación.

## Ubicación

- Para publicar SET en la raíz de un dominio, usa `public_html/index.html` o la carpeta equivalente de tu alojamiento.
- Para publicarlo dentro de una ruta como `midominio.com/set/`, crea la carpeta `set` y coloca dentro el archivo como `index.html`.
- El servidor debe entregar el archivo mediante HTTPS.

## Antes de abrir la beta

- Conserva una copia de la compilación anterior.
- Comprueba creación de objetos, guardado JSON y exportación PNG desde la URL pública.
- Indica a los usuarios que los proyectos se guardan en su propio navegador.
- Recomienda exportar periódicamente el proyecto JSON.
- Comprueba que el botón `Enviar comentarios` abre un correo dirigido a `elmordisquitofilms@gmail.com`.

## Actualizaciones

Cada nueva versión sustituye el `index.html` publicado. Los proyectos guardados en IndexedDB seguirán disponibles mientras se mantenga el mismo origen web. Cambiar de dominio, subdominio, protocolo o puerto crea un espacio de almacenamiento distinto para el navegador; cambiar únicamente la ruta no lo hace.
