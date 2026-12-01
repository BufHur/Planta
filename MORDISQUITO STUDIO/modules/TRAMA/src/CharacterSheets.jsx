import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { nameKey } from "../../../core/shared-data/studioProject.js";
import { emptySheet, isEmptySheet } from "./studioExport.js";
import { reduceImage } from "./imageTools.js";
import RelationsMap from "./RelationsMap.jsx";
import { relationsLine } from "./relations.js";

const FIELDS = [
  { key: "age", label: "Edad", rows: 1, placeholder: "30" },
  { key: "physical", label: "Descripción física", rows: 3, placeholder: "Cómo es, cómo se viste, qué se nota a primera vista" },
  { key: "personality", label: "Carácter", rows: 3, placeholder: "Cómo es por dentro y cómo reacciona" },
  { key: "goal", label: "Objetivo", rows: 2, placeholder: "Qué quiere en esta historia" },
  { key: "relations", label: "Relación con otros personajes", rows: 3, placeholder: "Con quién y cómo se relaciona" },
  { key: "notes", label: "Notas", rows: 3, placeholder: "Lo que quieras recordar" },
];

// El arco del personaje (vista Historia): lo que quiere, lo que cree al empezar y al acabar, y qué le lleva a cambiar.
const ARC = [
  { key: "shortGoal", label: "Meta a corto plazo", rows: 2, placeholder: "Qué quiere conseguir ahora" },
  { key: "longGoal", label: "Meta a largo plazo", rows: 2, placeholder: "Qué quiere de fondo" },
  { key: "beliefStart", label: "Cree al empezar", rows: 2, placeholder: "Qué piensa de sí mismo y del mundo al principio" },
  { key: "beliefEnd", label: "Cree al acabar", rows: 2, placeholder: "Qué ha cambiado en lo que cree" },
  { key: "change", label: "¿Qué le lleva a cambiar?", rows: 2, placeholder: "El suceso o la persona que lo mueve", wide: true },
  { key: "conflict", label: "Conflicto", rows: 2, placeholder: "Qué se le interpone" },
  { key: "turningPoint", label: "Momento decisivo", rows: 2, placeholder: "La escena donde decide" },
  { key: "dreamActor", label: "Actriz o actor soñado", rows: 1, placeholder: "Opcional" },
];

// Pestaña «Personajes»: lista de los personajes del guion y su ficha. Las fichas se guardan en el
// proyecto (modules.BIBLIA) enlazadas al personaje, no a su nombre: renombrarlo no las rompe.
export default function CharacterSheets({
  characters,
  selected: selectedProp,
  onSelect,
  mode: modeProp,
  onMode,
  scenes,
  numbering,
  bible,
  onUpdate,
  onRename,
  mentionCount = () => 0,
  relations = { links: [], layout: {} },
  onRelations = () => {},
  onExportRelations = () => {},
  cuesFor = () => [],
  onEditPart = () => {},
  onOpenBlock = () => {},
  onOpenScene,
  candidates = [],
  ignoredNames = [],
  knownOnly = new Set(),
  onConfirmCandidate = () => {},
  onIgnoreCandidate = () => {},
  onRestoreCandidate = () => {},
}) {
  const [ownSelected, setOwnSelected] = useState(characters[0]?.name ?? null);
  // El personaje y el modo (fichas o relaciones) pueden venir de fuera: Propiedades enseña los datos del personaje abierto.
  const selected = selectedProp !== undefined ? selectedProp : ownSelected;
  const setSelected = onSelect ?? setOwnSelected;
  const [draftName, setDraftName] = useState("");
  const [problem, setProblem] = useState("");
  const [renameMentions, setRenameMentions] = useState(true);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [ownMode, setOwnMode] = useState("fichas");
  const mode = modeProp ?? ownMode;
  const setMode = onMode ?? setOwnMode;
  const fileInput = useRef(null);

  // Si el personaje elegido ya no existe (por ejemplo, tras renombrarlo), se elige el primero.
  useEffect(() => {
    if (!characters.some((character) => character.name === selected)) setSelected(characters[0]?.name ?? null);
  }, [characters, selected]);

  useEffect(() => {
    setDraftName(selected ?? "");
    setProblem("");
  }, [selected]);

  if (!characters.length && !candidates.length && !ignoredNames.length) {
    return (
      <div className="character-sheets">
        <p className="empty-note">Los personajes aparecerán aquí cuando escribas sus diálogos en el guion.</p>
      </div>
    );
  }

  const key = nameKey(selected ?? "");
  const sheet = { ...emptySheet(), ...(bible[key] ?? {}) };
  const firstScene = scenes.find((scene) => (scene.characters ?? []).some((name) => nameKey(name) === key));
  const appearsIn = scenes.filter((scene) => scene.characters.includes(selected));
  const cues = voiceOpen ? cuesFor(selected) : [];
  const voiceWords = cues.reduce((total, cue) => total + cue.parts.filter((part) => part.type === "dialogue").reduce((sum, part) => sum + (part.text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length, 0), 0);

  function commitName() {
    const result = onRename(selected, draftName, { mentions: renameMentions });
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

  const withAge = candidates.filter((candidate) => candidate.age);
  const isKnownOnly = knownOnly.has(key);

  const modeTabs = (
    <div className="characters-mode" role="group" aria-label="Fichas o relaciones" hidden={modeProp !== undefined}>
      <button className={mode === "fichas" ? "tool-tab active" : "tool-tab"} onClick={() => setMode("fichas")}>Fichas</button>
      <button className={mode === "relaciones" ? "tool-tab active" : "tool-tab"} onClick={() => setMode("relaciones")}>Relaciones</button>
    </div>
  );
  if (mode === "relaciones") {
    return (
      <div className="character-sheets relations-mode">
        {modeTabs}
        <RelationsMap characters={characters} relations={relations} bible={bible} scenes={scenes} onChange={onRelations} onExportPdf={onExportRelations} />
      </div>
    );
  }
  const relationsText = relationsLine(relations?.links ?? [], key, (otherKey) => characters.find((character) => nameKey(character.name) === otherKey)?.name ?? otherKey);

  return (
    <div className="character-sheets">
      <div className="characters-mode-slot">{modeTabs}</div>
      <div className="cast-column">
      {candidates.length > 0 && (
        <section className="candidates" aria-label="Posibles personajes">
          <h3>Posibles personajes</h3>
          <p className="candidates-hint">
            Nombres en mayúsculas de la acción que nunca hablan. Son solo sugerencias: no cuentan hasta que los confirmes.
          </p>
          {withAge.length > 0 && (
            <button className="quiet-button candidates-all" onClick={() => withAge.forEach((candidate) => onConfirmCandidate(candidate.name))}>
              Confirmar las que llevan edad ({withAge.length})
            </button>
          )}
          <ul>
            {candidates.map((candidate) => (
              <li key={candidate.name} className={candidate.age ? "candidate marked" : "candidate"}>
                <div className="candidate-head">
                  <strong>{candidate.name}</strong>
                  <small>
                    {[
                      candidate.age ? `${candidate.age} años (marcado)` : null,
                      `${candidate.count} ${candidate.count === 1 ? "vez" : "veces"}`,
                      `${candidate.sceneCount} ${candidate.sceneCount === 1 ? "escena" : "escenas"}`,
                    ].filter(Boolean).join(" · ")}
                  </small>
                </div>
                <p className="candidate-sample">«…{candidate.sample}…»</p>
                <div className="candidate-actions">
                  <button className={candidate.age ? "primary-button" : "quiet-button"} onClick={() => onConfirmCandidate(candidate.name)}>
                    Es un personaje
                  </button>
                  <button className="quiet-button" onClick={() => onIgnoreCandidate(candidate.name)}>
                    No lo es
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ignoredNames.length > 0 && (
        <details className="ignored-names">
          <summary>Descartados ({ignoredNames.length})</summary>
          <ul>
            {ignoredNames.map((name) => (
              <li key={name}>
                <span>{name}</span>
                <button className="quiet-button" onClick={() => onRestoreCandidate(name)}>
                  Volver a sugerir
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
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
      </div>

      {characters.length === 0 ? (
        <p className="empty-note">Confirma un nombre de la lista para crear su ficha.</p>
      ) : (
      <section className="sheet" aria-label={`Ficha de ${selected}`}>
        {isKnownOnly && (
          <p className="known-only">
            Este personaje no habla en el guion: lo confirmaste tú. Cuenta en las escenas donde se le nombra.{" "}
            <button className="quiet-button" onClick={() => onIgnoreCandidate(selected)}>
              Quitar de personajes
            </button>
          </p>
        )}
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
            <small>Al cambiarlo se renombra en todo el guion y en su ficha; el personaje sigue siendo el mismo para SET y ORDEN.</small>
            {mentionCount(selected) > 0 && (
              <label className="sheet-check">
                <input type="checkbox" checked={renameMentions} onChange={(event) => setRenameMentions(event.target.checked)} />
                <span>Cambiar también las {mentionCount(selected)} {mentionCount(selected) === 1 ? "mención" : "menciones"} en la acción y los diálogos</span>
              </label>
            )}
          </label>
        </div>
        {problem && <p className="sheet-problem" role="status">{problem}</p>}
        {relationsText && <p className="sheet-relations"><b>Relaciones:</b> {relationsText}</p>}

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

        <details className="sheet-arc" open>
          <summary>Arco del personaje</summary>
          {firstScene && (
            <p className="sheet-first">Primera aparición: <button className="link-button" onClick={() => onOpenScene(firstScene.id)}>{numbering.get(firstScene.id)?.label ? `ESC. ${numbering.get(firstScene.id).label} · ` : ""}{firstScene.title}</button></p>
          )}
          <div className="sheet-fields">
            {ARC.map((field) => (
              <label key={field.key} className={field.wide ? "sheet-field wide" : "sheet-field"}>
                <span>{field.label}</span>
                <textarea rows={field.rows} value={sheet[field.key] ?? ""} placeholder={field.placeholder} onChange={(event) => onUpdate(key, field.key, event.target.value)} />
              </label>
            ))}
          </div>
        </details>

        <details className="sheet-voice" open={voiceOpen} onToggle={(event) => setVoiceOpen(event.currentTarget.open)}>
          <summary>
            Su voz: {cues.length} {cues.length === 1 ? "réplica" : "réplicas"} · {voiceWords} palabras
          </summary>
          {voiceOpen && (
            <ol className="voice-list">
              {cues.length === 0 && <li className="empty-note">Este personaje todavía no habla.</li>}
              {cues.map((cue) => (
                <li key={cue.id} className="voice-cue">
                  <div className="voice-where">
                    <button className="link-button" onClick={() => onOpenBlock(cue.id)} title="Ir a esta réplica en el guion">
                      {cue.sceneLabel ? `ESC. ${cue.sceneLabel} · ` : ""}{cue.sceneTitle}
                    </button>
                    {cue.extension && <small>({cue.extension})</small>}
                  </div>
                  {cue.parts.map((part) =>
                    part.type === "parenthetical" ? (
                      <input
                        key={part.id}
                        className="voice-paren"
                        value={part.text}
                        aria-label="Acotación"
                        onChange={(event) => onEditPart(part.id, part.type, event.target.value, false)}
                        onBlur={(event) => onEditPart(part.id, part.type, event.target.value, true)}
                      />
                    ) : (
                      <textarea
                        key={part.id}
                        className="voice-line"
                        rows={Math.max(2, Math.ceil(part.text.length / 60))}
                        value={part.text}
                        aria-label={`Réplica de ${selected}`}
                        onChange={(event) => onEditPart(part.id, part.type, event.target.value, false)}
                        onBlur={(event) => onEditPart(part.id, part.type, event.target.value, true)}
                      />
                    ),
                  )}
                </li>
              ))}
            </ol>
          )}
        </details>

        <div className="sheet-scenes">
          <h3>{appearsIn.length === 1 ? "Sale en 1 escena" : `Sale en ${appearsIn.length} escenas`}</h3>
          <ul>
            {appearsIn.map((scene) => (
              <li key={scene.id}>
                <button onClick={() => onOpenScene(scene.id)} title="Ir a esta escena en el guion">
                  <b>{numbering.get(scene.id)?.label}</b>
                  <span>{scene.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
      )}
    </div>
  );
}
