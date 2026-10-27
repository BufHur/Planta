import test from "node:test";
import assert from "node:assert/strict";
import { BACKUP_INTERVAL_MS, planBackupRotation, projectContentKey } from "./storage.js";

const at = (iso, extra = {}) => ({ savedAt: iso, scene: "Escena", objects: [], viewport: { centerX: 0, centerY: 0, zoom: 1 }, ...extra });

test("el encuadre y la fecha de guardado no cuentan como cambio de contenido", () => {
  const base = at("2026-10-27T10:00:00.000Z");
  const panned = { ...base, savedAt: "2026-10-27T10:00:05.000Z", viewport: { centerX: 400, centerY: 0, zoom: 2 } };
  assert.equal(projectContentKey(base), projectContentKey(panned));
  assert.notEqual(projectContentKey(base), projectContentKey({ ...base, scene: "Otra" }));
});

test("la primera edición guarda una candidata sin crear todavía la copia", () => {
  const previous = at("2026-10-27T10:00:00.000Z");
  assert.deepEqual(planBackupRotation({ previous, pending: undefined, contentChanged: true }), { pending: previous });
  assert.deepEqual(planBackupRotation({ previous: undefined, pending: undefined, contentChanged: true }), {});
  assert.deepEqual(planBackupRotation({ previous, pending: previous, contentChanged: false }), {});
});

test("la copia solo se renueva con una candidata de al menos cinco minutos", () => {
  const pending = at("2026-10-27T10:00:00.000Z", { scene: "Hace un rato" });
  const previous = at("2026-10-27T10:04:00.000Z", { scene: "Hace un momento" });
  const start = Date.parse(pending.savedAt);
  assert.deepEqual(planBackupRotation({ previous, pending, contentChanged: true, now: start + BACKUP_INTERVAL_MS - 1 }), {});
  assert.deepEqual(
    planBackupRotation({ previous, pending, contentChanged: true, now: start + BACKUP_INTERVAL_MS }),
    { backup: pending, pending: previous },
  );
  assert.deepEqual(
    planBackupRotation({ previous, pending: { ...pending, savedAt: undefined }, contentChanged: true, now: start }),
    { backup: { ...pending, savedAt: undefined }, pending: previous },
  );
});
