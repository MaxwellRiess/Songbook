/* Fills in browser features Songbook uses that older Safari lacks.

   The oldest device we know of is an iPad Mini 2, which stops at iOS 12. Its
   Safari (and Chrome, which on iOS runs on Safari's engine) has no <dialog>,
   no flexbox gap and several newer methods. The build step (scripts/build.js)
   rewrites newer syntax; this file supplies the missing features.

   Every fill checks for the feature first, so a current browser runs none of
   it. app.js imports this file before anything else. */
import dialogPolyfill from "dialog-polyfill";

function define(target, name, value) {
  Object.defineProperty(target, name, { value, writable: true, configurable: true });
}

// Element.replaceChildren: Safari 14.
if (!Element.prototype.replaceChildren) {
  const replaceChildren = function (...nodes) {
    while (this.lastChild) this.removeChild(this.lastChild);
    this.append(...nodes);
  };
  define(Element.prototype, "replaceChildren", replaceChildren);
  define(DocumentFragment.prototype, "replaceChildren", replaceChildren);
}

// String.matchAll: Safari 13.
if (!String.prototype.matchAll) {
  define(String.prototype, "matchAll", function (pattern) {
    const source = pattern instanceof RegExp ? pattern : new RegExp(pattern, "g");
    if (!source.global) throw new TypeError("matchAll needs a regular expression with the g flag.");
    const expression = new RegExp(source.source, source.flags);
    const text = String(this);
    const matches = [];
    let match;
    while ((match = expression.exec(text)) !== null) {
      matches.push(match);
      if (match[0] === "") expression.lastIndex += 1;
    }
    return matches[Symbol.iterator]();
  });
}

// Blob.text (and so File.text), used to read a backup file: Safari 14.
if (typeof Blob !== "undefined" && !Blob.prototype.text) {
  define(Blob.prototype, "text", function () {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(this);
    });
  });
}

// crypto.randomUUID, which gives every new song its id: Safari 15.4.
if (globalThis.crypto?.getRandomValues && !globalThis.crypto.randomUUID) {
  const target = typeof Crypto === "function" ? Crypto.prototype : globalThis.crypto;
  define(target, "randomUUID", function () {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  });
}

/* navigator.clipboard, used by Copy song: Safari 13.1. The older way copies a
   selection, so the text goes into a hidden text box first. */
if (!navigator.clipboard) {
  define(navigator, "clipboard", {
    writeText(text) {
      const box = document.createElement("textarea");
      box.value = text;
      box.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
      document.body.append(box);
      box.focus();
      box.setSelectionRange(0, text.length);
      const copied = document.execCommand("copy");
      box.remove();
      return copied ? Promise.resolve() : Promise.reject(new Error("Copying isn't available in this browser."));
    }
  });
}

/* <dialog> with showModal: Safari 15.4. The song editor, sync sign-in, chord
   explorer and tour are all dialogs. The class lets styles.css stand in for
   the browser's own dialog styles. */
if (typeof HTMLDialogElement !== "function" || !HTMLDialogElement.prototype.showModal) {
  document.documentElement.classList.add("dialog-polyfilled");
  document.querySelectorAll("dialog").forEach((dialog) => dialogPolyfill.registerDialog(dialog));
}

/* Flexbox gap: Safari 14.1. Safari 12 still reads gap (it applies to grid), so
   each flex container that sets one gets the same space as margins on its
   items instead. This only runs where flex gap is missing. */
function supportsFlexGap() {
  const probe = document.createElement("div");
  probe.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
  probe.append(document.createElement("div"), document.createElement("div"));
  document.body.append(probe);
  const supported = probe.scrollHeight === 1;
  probe.remove();
  return supported;
}

function gapSelectors() {
  const selectors = new Set();
  const walk = (rules) => {
    for (const rule of Array.from(rules)) {
      if (rule.cssRules && !rule.selectorText) {
        walk(rule.cssRules);
      } else if (rule.style && rule.selectorText) {
        const style = rule.style;
        if (style.getPropertyValue("gap") || style.getPropertyValue("row-gap") || style.getPropertyValue("column-gap")) {
          selectors.add(rule.selectorText);
        }
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    if (rules) walk(rules);
  }
  return Array.from(selectors).join(",");
}

function startFlexGapFill() {
  const applied = new Map(); // element -> { property, value } this fill set
  let scheduled = false;

  const baseMargin = (element, style, property) => {
    const ours = applied.get(element);
    return ours && ours.property === property ? 0 : parseFloat(style[property]) || 0;
  };

  const run = () => {
    scheduled = false;
    const selector = gapSelectors();
    const wanted = new Map();
    const wrapping = [];

    // Read everything first, then write, so the page lays out once per pass.
    if (selector) {
      for (const container of Array.from(document.querySelectorAll(selector))) {
        const style = getComputedStyle(container);
        if (style.display.indexOf("flex") === -1) continue;
        const column = style.flexDirection.indexOf("column") === 0;
        const reverse = style.flexDirection.indexOf("reverse") !== -1;
        const mainGap = parseFloat(column ? style.rowGap : style.columnGap) || 0;
        const crossGap = parseFloat(column ? style.columnGap : style.rowGap) || 0;
        if (!mainGap && !crossGap) continue;

        const items = Array.from(container.children).filter((child) => {
          const childStyle = getComputedStyle(child);
          return childStyle.display !== "none" && childStyle.position !== "absolute" && childStyle.position !== "fixed";
        });
        const mainProperty = column ? (reverse ? "marginBottom" : "marginTop") : reverse ? "marginRight" : "marginLeft";
        items.forEach((item, index) => {
          if (index === 0 || !mainGap) return;
          if (baseMargin(item, getComputedStyle(item), mainProperty) !== 0) return;
          wanted.set(item, { property: mainProperty, value: `${mainGap}px` });
        });
        if (!column && crossGap && style.flexWrap !== "nowrap") wrapping.push({ items, crossGap });
      }
    }

    const write = () => {
      for (const [element, ours] of applied) {
        const next = wanted.get(element);
        if (!next || next.property !== ours.property) element.style[ours.property] = "";
      }
      for (const [element, next] of wanted) {
        if (element.style[next.property] !== next.value) element.style[next.property] = next.value;
      }
      applied.clear();
      for (const [element, next] of wanted) applied.set(element, next);
    };
    write();

    // Wrapped rows: the first item on each later line loses its side margin
    // and every item past the first line gains the row gap above it.
    if (wrapping.length) {
      let changed = false;
      for (const { items, crossGap } of wrapping) {
        if (!items.length) continue;
        const firstTop = items[0].offsetTop;
        let lineTop = firstTop;
        items.forEach((item) => {
          const top = item.offsetTop;
          if (top <= firstTop + 1) return;
          if (top > lineTop + 1) {
            lineTop = top;
            if (wanted.get(item)) {
              wanted.delete(item);
              changed = true;
            }
          }
        });
        items.forEach((item) => {
          if (item.offsetTop > firstTop + 1 && !wanted.has(item)) {
            wanted.set(item, { property: "marginTop", value: `${crossGap}px` });
            changed = true;
          }
        });
      }
      if (changed) write();
    }
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(run);
  };

  new MutationObserver(schedule).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "hidden", "open"]
  });
  window.addEventListener("resize", schedule);
  // A theme stylesheet that finishes loading can bring new gaps.
  document.addEventListener("load", (event) => {
    if (event.target && event.target.tagName === "LINK") schedule();
  }, true);
  schedule();
}

if (!supportsFlexGap()) startFlexGapFill();
