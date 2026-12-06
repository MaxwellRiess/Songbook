/* A short walkthrough of Songbook for someone opening it for the first time.

   It is a dialog of cards rather than callouts pinned to the interface. The
   library is a sidebar on a computer and hidden behind the menu button on a
   phone, so most of what a tour would point at is not on screen half the time.
   The cards name each control as it is labelled instead, and the clipper
   steps link out to the install pages, which have room for the detail. */

const TOUR_SEEN_KEY = "songbook.tour.seen";

const STEPS = [
  {
    title: "Welcome to Songbook",
    body: `
      <p>Your own book of lyrics and chords, for playing from on a phone, tablet or computer.</p>
      <p>Songs are saved in this browser, so Songbook works offline. On a phone or tablet, use your browser's <strong>Add to Home Screen</strong> to open it like an app.</p>
      <p>This tour takes about a minute. You can come back to it from the <strong>?</strong> button at the top of the library.</p>`
  },
  {
    title: "Add your songs",
    body: `
      <p>The quickest way is to <strong>clip</strong> a song from Ultimate Guitar or GuitarTuna. The next two steps show how, on a computer and on an iPhone.</p>
      <p>You can also tap <strong>+</strong> at the top of the library to type or paste a song in yourself. Put the chords on their own line above the lyrics, the way most chord sites lay them out, and label parts with a line like <code>[Chorus]</code>.</p>`
  },
  {
    title: "Clip songs on a computer",
    body: `
      <p>The <strong>Songbook Clipper</strong> is a small extension for Chrome or Edge.</p>
      <ol>
        <li>Open a song on Ultimate Guitar or GuitarTuna and let it load.</li>
        <li>Click the Songbook icon in the browser toolbar.</li>
        <li>Click <strong>Clip current tab</strong>. The song appears here.</li>
      </ol>
      <p>It is not in the Chrome Web Store, so installing it takes a few extra clicks.</p>`,
    link: { href: "clipper/", label: "How to install the clipper" }
  },
  {
    title: "Clip songs on an iPhone",
    body: `
      <p>iPhones can't run browser extensions, so a Shortcut does the same job from Safari's <strong>Share</strong> button.</p>
      <p>Open the link below in Safari on your iPhone and follow its steps to add the Shortcut. After that, open a song in Safari, tap <strong>Share</strong>, then <strong>Clip to Songbook</strong>.</p>`,
    link: { href: "shortcut/", label: "Add the iPhone Shortcut" }
  },
  {
    title: "Playing a song",
    body: `
      <ul>
        <li><strong>Transpose</strong> changes the key, and <strong>Size</strong> the text, without changing the saved song.</li>
        <li><strong>Start</strong> at the bottom scrolls the song for you. Drag <strong>Speed</strong> to match the tempo.</li>
        <li>Tap any chord to see how to play it. The arrows step through other shapes up the neck.</li>
        <li><strong>Chords</strong> looks up any chord, and <strong>Harmony</strong> suggests other chords to try in place of the ones written.</li>
      </ul>`
  },
  {
    title: "Tuner, playlists and the library",
    body: `
      <ul>
        <li>Open <strong>Tuner</strong> in the library and tap a string to hear its note in standard tuning.</li>
        <li>Use <strong>Playlists</strong> to group songs for a gig or a practice session, and <strong>Add to playlist</strong> in a song's header to fill them.</li>
        <li>On a phone the library is tucked away. Tap the <strong>menu button</strong> at the top left to open it.</li>
      </ul>`
  },
  {
    title: "Keep your songs on every device",
    body: `
      <p>Until you sign in, songs stay on this device only. To get them on your phone and your computer:</p>
      <ol>
        <li>Open <strong>Settings and syncing</strong> in the library and tap <strong>Set up sync</strong>.</li>
        <li>Enter your email. Songbook emails you a code. There is no password to remember.</li>
        <li>Type the code in, and your songs sync.</li>
      </ol>
      <p>Do the same on each device, with the same email.</p>`,
    action: "sync"
  }
];

let elements = null;
let index = 0;
let handlers = {};

export function initTour({ onSetUpSync, autoStart = true } = {}) {
  const dialog = document.querySelector("#tourDialog");
  if (!dialog) return;
  handlers = { onSetUpSync };
  elements = {
    dialog,
    count: dialog.querySelector("#tourCount"),
    title: dialog.querySelector("#tourTitle"),
    body: dialog.querySelector("#tourBody"),
    link: dialog.querySelector("#tourLink"),
    dots: dialog.querySelector("#tourDots"),
    back: dialog.querySelector("#tourBackButton"),
    next: dialog.querySelector("#tourNextButton"),
    action: dialog.querySelector("#tourActionButton"),
    skip: dialog.querySelector("#tourSkipButton")
  };

  elements.back.addEventListener("click", () => show(index - 1));
  elements.next.addEventListener("click", () => {
    if (index === STEPS.length - 1) finish();
    else show(index + 1);
  });
  elements.skip.addEventListener("click", finish);
  elements.action.addEventListener("click", () => {
    finish();
    handlers.onSetUpSync?.();
  });
  // Escape closes the dialog without going through a button, and still counts
  // as having seen the tour.
  dialog.addEventListener("close", markSeen);
  dialog.addEventListener("keydown", (event) => {
    if (event.target.closest("input, textarea, select")) return;
    if (event.key === "ArrowRight" && index < STEPS.length - 1) show(index + 1);
    if (event.key === "ArrowLeft" && index > 0) show(index - 1);
  });

  for (const button of document.querySelectorAll("[data-start-tour]")) {
    button.addEventListener("click", startTour);
  }

  if (autoStart && !hasSeenTour()) startTour();
}

export function startTour() {
  if (!elements) return;
  show(0);
  if (!elements.dialog.open) elements.dialog.showModal();
  elements.next.focus();
}

function show(nextIndex) {
  index = Math.max(0, Math.min(STEPS.length - 1, nextIndex));
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  elements.count.textContent = `${index + 1} of ${STEPS.length}`;
  elements.title.textContent = step.title;
  // The step bodies are fixed strings in this file, never user content.
  elements.body.innerHTML = step.body;

  elements.link.hidden = !step.link;
  if (step.link) {
    elements.link.href = step.link.href;
    elements.link.textContent = step.link.label;
  }

  elements.action.hidden = step.action !== "sync";
  elements.back.disabled = index === 0;
  elements.next.textContent = last ? "Start using Songbook" : "Next";
  elements.next.classList.toggle("primary-button", !last || step.action !== "sync");
  elements.skip.hidden = last;

  elements.dots.replaceChildren(...STEPS.map((_, dotIndex) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "tour-dot";
    dot.setAttribute("aria-label", `Go to step ${dotIndex + 1}: ${STEPS[dotIndex].title}`);
    if (dotIndex === index) dot.setAttribute("aria-current", "step");
    dot.addEventListener("click", () => show(dotIndex));
    return dot;
  }));
}

function finish() {
  markSeen();
  elements.dialog.close();
}

function hasSeenTour() {
  try {
    return localStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

function markSeen() {
  try {
    localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    // Private browsing can refuse storage; the tour just shows again next time.
  }
}
