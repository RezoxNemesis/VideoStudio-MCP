/**
 * The OREZ look (owner, 5 Dec 2026: "videostudio look … so it matches with our OREZ OS").
 * On a PC running OREZ the app follows it by itself: black and white glass, the OREZ red only as a signal,
 * and the red hour (the first five minutes of every hour the accent turns red, like the OREZ clock and moon).
 * View → Look, or the command app.look {look: "orez" | "classic" | "auto"}, changes it; the choice is kept.
 *
 * The app's own colours are CSS variables (desktop.css :root), which body.orez overrides. Colours written as
 * numbers inside the style sheets (teal and violet glows) are recoloured once, rule by rule, and put back for Classic.
 */
const KEY = "vsd.look";
export type Look = "orez" | "classic" | "auto";
let onOrez = false;
let applied = false;
const saved = new Map<CSSStyleDeclaration, [string, string, string][]>();
// The classic colours and what they become in OREZ (alpha kept). The browser hands every colour back as rgb()/rgba(), so each is
// looked at by its hue: teal, blue and violet accents turn to white and greys (dark ones stay dark), pink to the OREZ red,
// and the blue-tinted dark panels to neutral black. Signal colours (warnings, errors, track colours) are left alone.
function orezColour(r: number, g: number, b: number): [number, number, number] | null {
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, d = mx - mn;
  if (d < 0.02) return null;                                         // already grey
  const sat = d / (1 - Math.abs(2 * l - 1) || 1);
  const R = r / 255, G = g / 255, B = b / 255;
  let h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; h = (h * 60 + 360) % 360;
  const grey = (v: number): [number, number, number] => { const x = Math.round(v * 255); return [x, x, x]; };
  if (l < 0.2 && h >= 150 && h <= 260) return grey(l * 0.92);            // blue-tinted dark panels and dark text on teal buttons -> neutral
  if (sat > 0.35 && h >= 150 && h < 200) return grey(l < 0.25 ? l : 0.95);   // teal -> white
  if (sat > 0.45 && h >= 200 && h < 236) return grey(l < 0.25 ? l : Math.max(0.78, l)); // blue accents -> light grey
  if (sat > 0.35 && h >= 236 && h < 290) return grey(l < 0.25 ? l : Math.max(0.74, l)); // violet -> soft grey
  if (sat > 0.5 && h >= 315 && h < 350) return [224, 50, 43];           // pink -> the OREZ red
  return null;
}
export function swap(v: string): string {
  return v.replace(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(\s*,\s*[\d.]+)?\s*\)/g, (m, r: string, g: string, b: string, a?: string) => {
    const c = orezColour(+r, +g, +b); if (!c) return m;
    return a ? `rgba(${c[0]}, ${c[1]}, ${c[2]}${a})` : `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  });
}

export function lookSetting(): Look {
  const v = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
  return v === "orez" || v === "classic" ? v : "auto";
}
export function lookActive(): boolean { return document.body.classList.contains("orez"); }

function recolour(on: boolean): void {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list: CSSRuleList) => {
      for (const r of Array.from(list)) {
        if (r instanceof CSSStyleRule) {
          const st = r.style;
          if (on) {
            const keep: [string, string, string][] = [];
            for (let i = 0; i < st.length; i++) {
              const p = st.item(i), v = st.getPropertyValue(p);
              if (p.startsWith("--")) continue;          // variables: body.orez sets those itself
              if (swap(v) !== v) keep.push([p, v, st.getPropertyPriority(p)]);
            }
            for (const [p, v, pr] of keep) st.setProperty(p, swap(v), pr);
            // white text on what is now a white accent: it takes the accent's own ink
            const bg = st.getPropertyValue("background") + st.getPropertyValue("background-color") + st.getPropertyValue("background-image");
            const fg = st.getPropertyValue("color").replace(/\s/g, "");
            if (/var\(--(accent|neon)\)/.test(bg) && /^(#fff|#ffffff|white|rgb\(255,255,255\))$/i.test(fg)) {
              keep.push(["color", st.getPropertyValue("color"), st.getPropertyPriority("color")]); st.setProperty("color", "var(--on-accent)", st.getPropertyPriority("color"));
            }
            if (keep.length) saved.set(st, keep);
          } else {
            const keep = saved.get(st); if (keep) for (const [p, v, pr] of keep) st.setProperty(p, v, pr);
          }
        } else if ("cssRules" in r) { try { walk((r as CSSGroupingRule).cssRules); } catch { /* */ } }
      }
    };
    walk(rules);
  }
  if (!on) saved.clear();
}

function redHour(): void { document.body.classList.toggle("orez-red", lookActive() && new Date().getMinutes() < 5); }

export function applyLook(look: Look = lookSetting()): boolean {
  const on = look === "orez" || (look === "auto" && onOrez);
  document.body.classList.toggle("orez", on);
  if (on !== applied) { recolour(on); applied = on; }
  redHour();
  return on;
}

export function setLook(look: Look): boolean {
  try { if (look === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, look); } catch { /* */ }
  return applyLook(look);
}

/** Called once at start with whether this PC runs OREZ (the desktop side looks for /etc/orez-release or ~/.config/orez). */
export function startLook(isOrez: boolean): void {
  onOrez = isOrez;
  applyLook();
  setInterval(redHour, 20000);
  // style sheets that arrive later (a page opened for the first time) are recoloured too
  new MutationObserver((m) => { if (lookActive() && m.some((x) => Array.from(x.addedNodes).some((n) => n.nodeName === "STYLE" || n.nodeName === "LINK"))) { recolour(false); recolour(true); } })
    .observe(document.head, { childList: true });
}

/** The accent colour as it is now (OREZ white, the red hour's red, or the classic teal), for things drawn on a canvas. */
export function accent(): string { return getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#3ee6c4"; }
