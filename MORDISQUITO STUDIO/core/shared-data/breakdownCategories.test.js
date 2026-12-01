import { test } from "node:test";
import assert from "node:assert/strict";
import { BREAKDOWN_CATEGORIES, breakdownCategory, breakdownCss, breakdownNameKey, breakdownSuggestedName, isBreakdownCategory } from "./breakdownCategories.js";

test("categorías del desglose: claves fijas y únicas, en el orden de la plantilla", () => {
  assert.deepEqual(BREAKDOWN_CATEGORIES.map((c) => c.key), ["wardrobe", "props", "extras", "set", "makeup", "hair", "stunts", "vehicles", "sound", "fx", "lighting", "equipment", "production"]);
  assert.equal(new Set(BREAKDOWN_CATEGORIES.map((c) => c.key)).size, BREAKDOWN_CATEGORIES.length);
  assert.deepEqual(BREAKDOWN_CATEGORIES.filter((c) => c.forCharacter).map((c) => c.key), ["wardrobe", "makeup", "hair"]);
  BREAKDOWN_CATEGORIES.forEach((c) => assert.equal(c.rgb.length, 3));
});

test("categoría desconocida → Producción; color y nombre para comparar", () => {
  assert.equal(isBreakdownCategory("props"), true);
  assert.equal(isBreakdownCategory("nada"), false);
  assert.equal(breakdownCategory("nada").key, "production");
  assert.equal(breakdownCss("props"), "rgb(120, 70, 150)");
  assert.equal(breakdownNameKey("  La  Pistola "), breakdownNameKey("la pistola"));
  assert.equal(breakdownNameKey("Camión"), "camion");
  assert.equal(breakdownNameKey("La pistola"), breakdownNameKey("pistola"));
  assert.equal(breakdownNameKey("una Pistola"), "pistola");
  assert.equal(breakdownNameKey("Los"), "los"); // solo un artículo: se queda como está
  assert.notEqual(breakdownNameKey("Lámpara"), breakdownNameKey("ámpara"));
});

test("nombre propuesto al etiquetar: sin artículo y con mayúscula", () => {
  assert.equal(breakdownSuggestedName("una pistola vieja"), "Pistola vieja");
  assert.equal(breakdownSuggestedName("  vela "), "Vela");
  assert.equal(breakdownSuggestedName("Las"), "Las");
});
