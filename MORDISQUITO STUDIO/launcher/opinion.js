// Formulario de opinión para las personas que prueban MORDISQUITO STUDIO. No envía nada a ningún
// sitio: junta las respuestas en un texto que la persona copia o guarda y le manda a Juan.
// El borrador se recuerda en este equipo por si se cierra la ventana a medias.

const DRAFT_KEY = "mordisquito-opinion";
const form = document.getElementById("form");
const $ = (id) => document.getElementById(id);

const QUESTIONS = [
  ["perfil", "Qué hace"],
  ["probado", "Ha probado"],
  ["nota", "En general"],
  ["entendido", "Ha entendido cada parte sin ayuda"],
  ["usaria", "Lo usaría en un proyecto real"],
  ["gusta", "Lo que más le ha gustado"],
  ["falla", "Lo que le ha confundido o ha fallado"],
  ["falta", "Lo que echa de menos"],
  ["nombre", "Nombre"],
];

function answers() {
  const data = new FormData(form);
  return Object.fromEntries(QUESTIONS.map(([name]) => [name, data.getAll(name).map((value) => String(value).trim()).filter(Boolean)]));
}

function asText(values) {
  const lines = QUESTIONS
    .filter(([name]) => values[name].length)
    .map(([name, label]) => `${label}: ${values[name].join(", ")}`);
  if (!lines.length) return "";
  const date = new Date().toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
  return [`Opinión sobre MORDISQUITO STUDIO (${date})`, "", ...lines].join("\n");
}

function refresh() {
  const values = answers();
  $("preview").value = asText(values) || "Aquí aparecerán tus respuestas.";
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  } catch {
    // Sin almacenamiento: no se recuerda el borrador, pero el formulario funciona igual.
  }
}

function restore() {
  let values = null;
  try {
    values = JSON.parse(localStorage.getItem(DRAFT_KEY));
  } catch {
    values = null;
  }
  if (!values) return;
  Object.entries(values).forEach(([name, list]) => {
    form.querySelectorAll(`[name="${name}"]`).forEach((field) => {
      if (field.type === "radio" || field.type === "checkbox") field.checked = list.includes(field.value);
      else field.value = list[0] ?? "";
    });
  });
}

function say(text) {
  $("message").textContent = text;
}

$("copy").onclick = async () => {
  const text = asText(answers());
  if (!text) return say("Todavía no has respondido nada.");
  try {
    await navigator.clipboard.writeText(text);
    say("Copiado. Pégalo en un WhatsApp o un email para Juan. ¡Gracias!");
  } catch {
    $("preview").select();
    say("No se ha podido copiar solo: el texto está seleccionado abajo, cópialo con Ctrl+C.");
  }
};

$("save").onclick = () => {
  const text = asText(answers());
  if (!text) return say("Todavía no has respondido nada.");
  const link = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })),
    download: "Opinion MORDISQUITO STUDIO.txt",
  });
  link.click();
  URL.revokeObjectURL(link.href);
  say("Guardado. Mándale ese archivo a Juan. ¡Gracias!");
};

form.addEventListener("input", refresh);
form.addEventListener("change", refresh);
restore();
refresh();
