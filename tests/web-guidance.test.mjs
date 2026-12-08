import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  destructiveConfirmApproved,
  pointerIsOutsideBox,
  shouldCloseOnPointerUp,
} from "../scripts/domain/dialog-dismiss.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("pointer outside uses the dialog box, not the event target", () => {
  const box = { left: 10, right: 110, top: 20, bottom: 220 };
  assert.equal(pointerIsOutsideBox(box, { x: 0, y: 40 }), true);
  assert.equal(pointerIsOutsideBox(box, { x: 10, y: 20 }), false);
  assert.equal(pointerIsOutsideBox(box, { x: 60, y: 80 }), false);
  assert.equal(pointerIsOutsideBox(box, { x: 111, y: 80 }), true);
});

test("light dismiss fallback closes only when press and release are both outside", () => {
  assert.equal(shouldCloseOnPointerUp({
    closedBySupported: false,
    pressedOutside: true,
    releasedOutside: true,
  }), true);
  assert.equal(shouldCloseOnPointerUp({
    closedBySupported: false,
    pressedOutside: true,
    releasedOutside: false,
  }), false);
  assert.equal(shouldCloseOnPointerUp({
    closedBySupported: true,
    pressedOutside: true,
    releasedOutside: true,
  }), false);
});

test("destructive confirm accepts only the confirm return value", () => {
  assert.equal(destructiveConfirmApproved("confirm"), true);
  assert.equal(destructiveConfirmApproved("cancel"), false);
  assert.equal(destructiveConfirmApproved(""), false);
});

test("login dialogs declare closedby=any and do not compare event.target to the dialog", () => {
  const prompt = read("../src/app-ui/login-prompt.ts");
  const gate = read("../src/shared/login-gate.ts");
  const html = read("../src/html/index.html");
  for (const source of [prompt, gate]) {
    assert.equal(source.includes("event.target === "), false);
    assert.match(source, /bindDialogLightDismiss/);
  }
  assert.match(html, /id="reaction-login-dialog"[^>]*closedby="any"/);
  assert.match(gate, /closedby/);
});

test("destructive confirms use a dialog whose safe action is autofocused", () => {
  const sources = [
    "../src/account-page.ts",
    "../src/alerts-ui/rules-view.ts",
    "../src/alerts-ui/channels.ts",
    "../src/account-ui/push-controls.ts",
  ].map(read);
  for (const source of sources) {
    assert.equal(source.includes("window.confirm"), false);
    assert.match(source, /confirmDestructive/);
  }
  const helper = read("../src/shared/destructive-confirm.ts");
  assert.match(helper, /autofocus/);
  assert.match(helper, /value="cancel"/);
  assert.match(helper, /method="dialog"/);
  const cancelAt = helper.indexOf("value=\"cancel\"");
  const confirmAt = helper.indexOf("value=\"confirm\"");
  const focusAt = helper.indexOf("autofocus");
  assert.ok(cancelAt !== -1 && confirmAt !== -1 && focusAt !== -1);
  assert.ok(focusAt < confirmAt);
  assert.ok(Math.abs(focusAt - cancelAt) < 80);
});

test("active color scheme is explicit for light and dark", () => {
  const theme = read("../theme.css");
  assert.match(theme, /:root\s*\{[^}]*color-scheme:\s*light/);
  assert.match(theme, /:root\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark/);
  const bootstrap = read("../theme-bootstrap.js");
  assert.equal(bootstrap.includes("defer"), false);
});

test("focus rings stay visible when outline was removed", () => {
  const alerts = read("../alerts.css");
  const styles = read("../styles.css");
  assert.match(alerts, /\.alert-form select:focus-visible/);
  assert.doesNotMatch(alerts, /\.alert-form select:focus\s*[,{]/);
  assert.doesNotMatch(alerts, /outline:\s*none/);
  assert.match(alerts, /forced-colors:\s*active/);
  assert.match(styles, /\.store-filter-chip:focus-visible\s*\{[^}]*outline:\s*3px solid/);
  assert.match(styles, /forced-colors:\s*active/);
  const chipRule = styles.slice(styles.indexOf(".store-filters--chips .store-filter-chip:focus-visible"));
  assert.doesNotMatch(chipRule.slice(0, 500), /outline:\s*none/);
});

test("off-screen offer cards defer paint without covering the first rows", () => {
  const styles = read("../styles.css");
  assert.match(styles, /content-visibility:\s*auto/);
  assert.match(styles, /contain-intrinsic-size:\s*auto none auto /);
  assert.match(styles, /nth-child\(n \+ /);
});
