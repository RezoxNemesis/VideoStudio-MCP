/**
 * The command palette (Ctrl+K): everything VideoStudio can do, by name. Type a few letters, press Enter, fill in the blanks, Run.
 * Recipes come first: a recipe is a chain of commands saved under one name (recipe.save), the same ones Claude runs with one call.
 * (1 Dec 2026, owner: "one single powerful feature which you and I can use for a variety of works".)
 */
import type { Studio } from "../../../src/app/studio";
import { commandList, recipeList, runCommand, type Recipe } from "../../../src/agent/api";
import { toast } from "../../../src/ui/dom";
import { b, h } from "./kit";

type Row = { kind: "recipe" | "command"; name: string; about: string; recipe?: Recipe };
let open: HTMLElement | null = null;

const blanks = (s: string) => { const m = /^\{([^}]*)\}/.exec(s); return m ? m[1]! : ""; };
const first = (s: string) => { const t = s.replace(/^\{[^}]*\}\s*/, ""), i = t.search(/[.:](\s|$)/); return ((i > 20 ? t.slice(0, i + 1) : t) || (blanks(s) ? `needs: ${blanks(s)}` : "")).slice(0, 150); };
function rows(): Row[] {
  return [...recipeList().map((r): Row => ({ kind: "recipe", name: r.name, about: r.about ?? `${r.steps.length} steps`, recipe: r })), ...commandList().map((c): Row => ({ kind: "command", name: c.op, about: c.help }))];
}
/** every word typed must be somewhere in the name or what it does; a match in the name counts most */
function rank(r: Row, q: string): number {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return r.kind === "recipe" ? 2 : 1;
  const n = r.name.toLowerCase(), a = r.about.toLowerCase(); let sc = 0;
  for (const w of words) { if (n.includes(w)) sc += n.startsWith(w) ? 6 : 4; else if (a.includes(w)) sc += 1; else return 0; }
  return sc + (r.kind === "recipe" ? 1 : 0);
}
const show = (v: unknown) => { const t = typeof v === "string" ? v : JSON.stringify(v, (_k, x: unknown) => (typeof x === "string" && x.length > 300 ? `${x.slice(0, 300)}… (${x.length} characters)` : x), 1); return (t ?? "done").slice(0, 6000); };

export function openPalette(s: Studio): void {
  if (open) { open.remove(); open = null; return; }
  const all = rows(); let list: Row[] = [], at = 0;
  const inp = h("input", { class: "inp pal-in", placeholder: "Type what you want to do: render, caption, voice, recipe…", spellcheck: "false" }) as HTMLInputElement;
  const listEl = h("div", { class: "pal-list" }), pane = h("div", { class: "pal-pane" }), box = h("div", { class: "pal" }, inp, listEl, pane), bg = h("div", { class: "modal-bg pal-bg" }, box);
  const close = () => { bg.remove(); open = null; };
  const draw = () => {
    list = all.map((r) => [r, rank(r, inp.value)] as const).filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 60).map((x) => x[0]); at = Math.min(at, Math.max(0, list.length - 1)); listEl.replaceChildren();
    list.forEach((r, i) => { const row = h("div", { class: `pal-row ${i === at ? "on" : ""}` }, h("span", { class: `pal-tag ${r.kind}` }, r.kind === "recipe" ? "recipe" : r.name.split(".")[0] ?? ""), h("b", {}, r.name), h("span", { class: "pal-about" }, first(r.about))); row.addEventListener("click", () => pick(r)); listEl.append(row); });
    if (!list.length) listEl.append(h("div", { class: "pal-none" }, "Nothing by that name. Try another word."));
  };
  const pick = (r: Row) => {
    pane.replaceChildren(); listEl.style.display = "none"; const fields: [string, HTMLInputElement | HTMLTextAreaElement, unknown][] = [], out = h("pre", { class: "pal-out" });
    const head = h("div", { class: "pal-head" }, h("b", {}, r.name), h("span", {}, r.kind === "recipe" ? "recipe" : "command"));
    pane.append(head, h("div", { class: "pal-help" }, r.kind === "recipe" ? r.about : r.about.slice(0, 900)));
    if (r.kind === "recipe") { for (const [k, v] of Object.entries(r.recipe!.params ?? {})) { const f = h("input", { class: "inp", value: typeof v === "string" ? v : JSON.stringify(v), spellcheck: "false" }) as HTMLInputElement; fields.push([k, f, v]); pane.append(h("label", { class: "pal-f" }, h("span", {}, k), f)); } }
    else { const f = h("textarea", { class: "inp pal-json", spellcheck: "false", rows: "3", placeholder: blanks(r.about) ? `{ ${blanks(r.about).slice(0, 200)} }` : "{}" }) as HTMLTextAreaElement; fields.push(["", f, {}]); pane.append(h("label", { class: "pal-f" }, h("span", {}, "blanks (JSON)"), f)); }
    const run = async () => {
      try {
        let cmd: Record<string, unknown>;
        if (r.kind === "recipe") { const args: Record<string, unknown> = {}; for (const [k, f, d] of fields) { const t = f.value.trim(); args[k] = typeof d === "string" ? t : t === "" ? d : JSON.parse(t); } cmd = { op: "recipe.run", name: r.name, args }; }
        else cmd = { ...(fields[0]![1].value.trim() ? (JSON.parse(fields[0]![1].value) as Record<string, unknown>) : {}), op: r.name };
        out.textContent = "Working…"; const res = await runCommand(s, cmd as { op: string }); out.textContent = res.ok ? show(res.result) : `Did not work: ${res.error ?? ""}`; toast(res.ok ? `${r.name}: done` : `${r.name}: failed`, res.ok ? "ok" : "error");
      } catch (e) { out.textContent = `The blanks are not valid JSON: ${e instanceof Error ? e.message : String(e)}`; }
    };
    pane.append(h("div", { class: "row", style: "gap:8px;margin-top:10px" }, b("Run", "play", () => void run(), "pri"), b("Back", null, () => { pane.replaceChildren(); listEl.style.display = ""; inp.focus(); })), out);
    (fields[0]?.[1] ?? inp).focus();
  };
  inp.addEventListener("input", () => { at = 0; pane.replaceChildren(); listEl.style.display = ""; draw(); });
  box.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") return close();
    if (document.activeElement !== inp) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) (pane.querySelector("button.pri") as HTMLButtonElement | null)?.click(); return; }
    if (e.key === "ArrowDown") { at = Math.min(list.length - 1, at + 1); draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { at = Math.max(0, at - 1); draw(); e.preventDefault(); } else if (e.key === "Enter" && list[at]) pick(list[at]!);
    listEl.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  });
  bg.addEventListener("mousedown", (e) => e.target === bg && close());
  document.body.append(bg); open = bg; draw(); inp.focus();
}
