import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { nameKey } from "../../../core/shared-data/studioProject.js";
import { emptySheet, isEmptySheet } from "./studioExport.js";
import { reduceImage } from "./imageTools.js";

const FIELDS = [
  { key: "age", label: "Edad", rows: 1, placeholder: "30" },
  { key: "physical", label: "Descripción física", rows: 3, placeholder: "Cómo es, cómo se viste, qué se nota a primera vista" },
  { key: "personality", label: "Carácter", rows: 3, placeholder: "Cómo es por dentro y cómo reacciona" },
  { key: "goal", label: "Objetivo", rows: 2, placeholder: "Qué quiere en esta historia" },
  { key: "relations", label: "Relación con otros personajes", rows: 3, placeholder: "Con quién y cómo se relaciona" },
  { key: "notes", label: "Notas", rows: 3, placeholder: "Lo que quieras recordar" },
];

// Pestaña «Personajes»: lista de los personajes del guion y su ficha. Las fichas se guardan en el
// proyecto (modules.BIBLIA) enlazadas al personaje, no a su nombre: renombrarlo no las rompe.
export default function CharacterSheets({ characters, scenes, numbering, bible, onUpdate, onRename, onOpenScene }) {
  const [selected, setSelected] = useState(characters[0]?.name ?? null);
  const [draftName, setDraftName] = useState("");
  const [problem, setProblem] = useState("");
  const fileInput = useRef(null);

  // Si el personaje elegido ya no existe (por ejemplo, tras renombrarlo), se elige el primero.
  useEffect(() => {
    if (!characters.some((character) => character.name === selected)) setSelected(characters[0]?.name ?? null);
  }, [characters, selected]);

  useEffect(() => {
    setDraftName(selected ?? "");
    setProblem("");
  }, [selected]);

  if (!characters.length) {
    return (
      <div className="character-sheets">
        <p className="empty-note">Los personajes aparecerán aquí cuando escribas sus diálogos en el guion.</p>
      </div>
    );
  }

  const key = nameKey(selected ?? "");
  const sheet = { ...emptySheet(), ...(bible[key] ?? {}) };
  const appearsIn = scenes.filter((scene) => scene.characters.includes(selected));

  function commitName() {
    const result = onRename(selected, draftName);
    if (result?.ok === false) {
      setProblem(result.message);
      setDraftName(selected);
      return;
    }
    setProblem("");
    const next = String(draftName).replace(/\s+/g, " ").trim().toUpperCase();
    if (next) setSelected(next);
  }

  async function pickImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      onUpdate(key, "image", await reduceImage(file));
      setProblem("");
    } catch (error) {
      setProblem(error.message);
    }
  }

  return (
    <div className="character-sheets">
      <ul className="cast-list" aria-label="Personajes">
        {characters.map((character) => (
          <li key={character.name}>
            <button
              className={character.name === selected ? "cast-row active" : "cast-row"}
              onClick={() => setSelected(character.name)}
            >
              <span className="cast-photo" aria-hidden="true">
                {bible[nameKey(character.name)]?.image ? <img src={bible[nameKey(character.name)].image} alt="" /> : character.name.slice(0, 1)}
              </span>
              <span className="cast-name">{character.name}</span>
              <small>{isEmptySheet(bible[nameKey(character.name)]) ? "sin ficha" : "con ficha"}</small>
            </button>
          </li>
        ))}
      </ul>

      <section className="sheet" aria-label={`Ficha de ${selected}`}>
        <div className="sheet-head">
          <div className="sheet-photo">
            {sheet.image ? <img src={sheet.image} alt={`Imagen de referencia de ${selected}`} /> : <span>{selected?.slice(0, 1)}</span>}
            <div className="sheet-photo-actions">
              <button className="quiet-button" onClick={() => fileInput.current?.click()} title="Imagen de referencia (se reduce y se guarda dentro del proyecto)">
                <ImagePlus size={15} />
                {sheet.image ? "Cambiar" : "Añadir imagen"}
              </button>
              {sheet.image && (
                <button className="icon-button" title="Quitar la imagen" onClick={() => onUpdate(key, "image", "")}>
                  <Trash2 size={15} />
                </button>
              )}
              <input ref={fileInput} className="visually-hidden" type="file" accept="image/*" onChange={pickImage} />
            </div>
          </div>
          <label className="sheet-name">
            <span>Nombre</span>
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              onBlur={commitName}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  commitName();
                  event.currentTarget.blur();
                }
                if (event.key === "Escape") {
                  setDraftName(selected);
                  event.currentTarget.blur();
                }
              }}
            />
            <small>Al cambiarlo se renombra en todo el guion (no en las menciones dentro de acciones y diálogos).</small>
          </label>
        </div>
        {problem && <p className="sheet-problem" role="status">{problem}</p>}

        <div className="sheet-fields">
          {FIELDS.map((field) => (
            <label key={field.key} className={field.key === "age" ? "sheet-field short" : "sheet-field"}>
              <span>{field.label}</span>
              <textarea
                rows={field.rows}
                value={sheet[field.key]}
                placeholder={field.placeholder}
                onChange={(event) => onUpdate(key, field.key, event.target.value)}
              />
            </label>
          ))}
        </div>

        <div className="sheet-scenes">
          <h3>{appearsIn.length === 1 ? "Sale en 1 escena" : `Sale en ${appearsIn.length} escenas`}</h3>
          <ul>
            {appearsIn.map((scene) => (
              <li key={scene.id}>
                <button onClick={() => onOpenScene(scene.id)} title="Ir a esta escena en el guion">
                  <b>{numbering.get(scene.id)?.code}</b>
                  <span>{scene.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
