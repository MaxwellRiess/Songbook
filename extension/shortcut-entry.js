(() => {
  // The tail of the built iPhone snippet. iOS has no way to run a Chrome
  // extension, so the Shortcuts action "Run JavaScript on Web Page" plays the
  // part the popup plays on a desktop: it runs the readers above against the
  // Safari page and hands back a Songbook URL for the Shortcut to open. The app
  // decodes the #import= payload on load, saves it and syncs it.
  //
  // The result is always a URL, failure included: a failed clip opens Songbook
  // on #clip-error/, and the app shows the message. That keeps the Shortcut to
  // two actions, this one and Open URLs, with no branch to build by hand.
  //
  // The URL carries no "=" or "&". Shortcuts reads text shaped like a query
  // string as a dictionary, and Open URLs then opened only its key: everything
  // up to "#import", without the song. Base64url without padding never contains
  // either character, and encodeURIComponent escapes both.
  //
  // Change this to http://127.0.0.1:3000 to clip into a local development copy.
  const SONGBOOK_URL = "https://maxwellriess.github.io/Songbook";

  // Safari carries far longer URLs than this, but a sheet that overruns should
  // say so rather than arrive silently truncated and half-imported.
  const MAX_URL_LENGTH = 60000;

  // Defined by the Shortcuts action. Absent when the extension injects these
  // same files, which is why this tail does nothing there.
  if (typeof completion !== "function") return;

  const base = SONGBOOK_URL.replace(/\/+$/, "");

  Promise.resolve()
    .then(() => globalThis.songbookClipper.extractSong(document))
    .then((song) => {
      const url = `${base}/#import/${encodeBase64Url(JSON.stringify(song))}`;
      if (url.length > MAX_URL_LENGTH) {
        throw new Error("This chord sheet is too long to pass through a URL. Clip it with the browser extension instead.");
      }
      completion(url);
    })
    .catch((error) => completion(`${base}/#clip-error/${encodeURIComponent(error?.message || "Clip failed.")}`));

  // The app decodes with atob over the same base64url alphabet, so the padding
  // and the two substituted characters have to match what it expects.
  function encodeBase64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
})();
