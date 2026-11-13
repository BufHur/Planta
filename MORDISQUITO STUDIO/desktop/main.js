// MORDISQUITO STUDIO como programa de escritorio (Electron).
//
// Es la misma aplicación única de launcher/, con TRAMA, SET y ORDEN compiladas, servida desde
// dentro del programa con la dirección fija app://studio/. Al ser siempre la misma dirección,
// los proyectos que se guardan en el programa (el almacén del navegador) siguen ahí al volver a
// abrirlo. Los archivos .mordi se guardan y abren con las ventanas normales de Windows.

const { app, BrowserWindow, Menu, net, protocol, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "app");
const START = "app://studio/launcher/index.html";

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

// Modo de prueba (--prueba): ventana oculta, datos aparte y un recorrido automático por el
// ejemplo; escribe lo que ha visto y se cierra. Para comprobar el programa ya empaquetado.
const TEST = process.argv.includes("--prueba");
if (TEST) app.setPath("userData", path.join(app.getPath("temp"), `mordisquito-prueba-${process.pid}`));

// Una sola ventana del programa: si se abre otra vez, se trae al frente la que ya está.
if (!TEST && !app.requestSingleInstanceLock()) app.quit();

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: "MORDISQUITO STUDIO",
    show: !TEST,
    backgroundColor: "#f3efe8",
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: true },
  });
  mainWindow.webContents.session.setSpellCheckerLanguages(["es-ES"]);

  // Páginas propias (el formulario de opinión) en una ventana nueva; enlaces de fuera, en el navegador.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("app://studio/")) {
      return { action: "allow", overrideBrowserWindowOptions: { width: 820, height: 900, autoHideMenuBar: true, icon: path.join(__dirname, "icon.png") } };
    }
    shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("app://studio/")) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.loadURL(START);
  if (TEST) mainWindow.webContents.once("did-finish-load", runTest);
}

async function runTest() {
  const errors = [];
  mainWindow.webContents.on("console-message", (details) => {
    if (details.level === "error") errors.push(details.message);
  });
  const result = await mainWindow.webContents.executeJavaScript(`(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const frameText = () => document.getElementById("stage").contentDocument?.body?.innerText ?? "";
    const open = (name) => [...document.querySelectorAll("#sections button")].find((button) => button.textContent === name).click();
    await wait(800);
    document.getElementById("open-example").click();
    await wait(3000);
    const seen = { titulo: document.getElementById("title").value };
    seen.guion = /INT\\. SALÓN - NOCHE/.test(frameText());
    open("Planta"); await wait(3000);
    seen.planta = (frameText().match(/ESC\\.\\s*[0-9A-Z]+[^\\n]*/) || [""])[0];
    open("Plan de rodaje"); await wait(3000);
    seen.plan = /LUC[IÍ]A/.test(frameText());
    seen.guardarArchivo = typeof window.showSaveFilePicker === "function";
    seen.estado = document.getElementById("status").textContent;
    return seen;
  })()`);
  console.log(`PRUEBA ${JSON.stringify({ ...result, errores: errors })}`);
  app.quit();
}

app.whenReady().then(() => {
  // Sirve los archivos de la aplicación desde la carpeta app/ del programa, sin salir de ella.
  protocol.handle("app", (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
    if (!file.startsWith(ROOT)) return new Response("No permitido", { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "Archivo", submenu: [{ role: "quit", label: "Salir" }] },
    { label: "Editar", submenu: [
      { role: "undo", label: "Deshacer" }, { role: "redo", label: "Rehacer" }, { type: "separator" },
      { role: "cut", label: "Cortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Pegar" }, { role: "selectAll", label: "Seleccionar todo" },
    ] },
    { label: "Ver", submenu: [
      { role: "reload", label: "Recargar" }, { role: "togglefullscreen", label: "Pantalla completa" },
      { role: "zoomIn", label: "Ampliar" }, { role: "zoomOut", label: "Reducir" }, { role: "resetZoom", label: "Tamaño normal" },
      { type: "separator" }, { role: "toggleDevTools", label: "Herramientas de desarrollo" },
    ] },
  ]));

  createWindow();
});

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

app.on("window-all-closed", () => app.quit());
