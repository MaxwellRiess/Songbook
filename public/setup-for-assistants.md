# Setting up Songbook: instructions for an AI assistant

You are helping someone set up **Songbook**, a free web app for keeping lyrics
and chords. These instructions are written for you, the assistant. Work through
them with the person, step by step, in plain language. Most of the work is
theirs to click; your job is to do the downloading and to tell them exactly
what to click and where.

- App: https://maxwellriess.github.io/Songbook/
- Clipper download: https://maxwellriess.github.io/Songbook/songbook-clipper.zip
- iPhone Shortcut page: https://maxwellriess.github.io/Songbook/shortcut/

Ask first which of these they want, then do only those:

1. The **browser clipper** on this computer (Chrome, Edge, Brave, Arc or another
   Chromium browser), which saves songs from Ultimate Guitar and GuitarTuna into
   Songbook with one click.
2. The **iPhone Shortcut**, which does the same from Safari on an iPhone.
3. **Sync**, so their songs appear on every device.

## Ground rules

- Do not install the extension by editing browser profile or preference files,
  or by starting the browser with `--load-extension` or similar flags. The
  person adds it through the browser's own extensions page, so they see and
  approve what is being installed.
- Never ask for, read or type the sign-in code Songbook emails them. They type
  it into Songbook themselves.
- Safari and Firefox on a computer cannot run this clipper. If that is all they
  have, say so and offer the iPhone Shortcut or adding songs by hand instead.

## 1. The browser clipper

### Download and unzip it to a permanent folder

The browser loads the extension from this folder every time it starts, so it
must stay where it is. Put it in the person's home folder as
`songbook-clipper`. If that folder already exists, this is an update: replace
its contents.

macOS or Linux:

```sh
curl -fL -o "${TMPDIR:-/tmp}/songbook-clipper.zip" https://maxwellriess.github.io/Songbook/songbook-clipper.zip
rm -rf "$HOME/songbook-clipper"
unzip -q -o "${TMPDIR:-/tmp}/songbook-clipper.zip" -d "$HOME"
ls "$HOME/songbook-clipper/manifest.json"
```

Windows (PowerShell):

```powershell
$zip = Join-Path $env:TEMP "songbook-clipper.zip"
Invoke-WebRequest https://maxwellriess.github.io/Songbook/songbook-clipper.zip -OutFile $zip
Remove-Item -Recurse -Force "$HOME\songbook-clipper" -ErrorAction SilentlyContinue
Expand-Archive $zip -DestinationPath $HOME -Force
Test-Path "$HOME\songbook-clipper\manifest.json"
```

The zip holds a single top-level folder, `songbook-clipper`, with
`manifest.json` directly inside it. Tell the person the full path of that
folder; they will need it in a moment.

### Open the extensions page for them

Try to open it in the browser they use. If the command does not work, ask them
to type the address into the browser's address bar themselves.

- macOS, Chrome: `open -a "Google Chrome" "chrome://extensions"`
- macOS, Edge: `open -a "Microsoft Edge" "edge://extensions"`
- macOS, Brave: `open -a "Brave Browser" "brave://extensions"`
- Windows, Chrome: `start chrome chrome://extensions`
- Windows, Edge: `start msedge edge://extensions`

### Tell them what to click

Give them these steps, using the real folder path:

1. Turn on **Developer mode**. In Chrome and Brave it is a switch at the top
   right of the extensions page; in Edge it is in the left sidebar. It only
   allows adding extensions from a folder.
2. Click **Load unpacked**.
3. Choose the `songbook-clipper` folder in their home folder. On a Mac, pressing
   **Cmd+Shift+G** in the file picker lets them paste the path.
4. Click the puzzle-piece icon in the toolbar and pin **Songbook Clipper**, so
   its guitar-pick icon stays in view.

Ask them to confirm that **Songbook Clipper** now shows on the extensions page.

### Check it works

Ask them to open any song on https://www.ultimate-guitar.com or
https://guitartuna.com, wait for it to load, click the Songbook icon in the
toolbar, and click **Clip current tab**. The popup should say
**Saved to Songbook**, and the song appears in Songbook in that browser. They
should leave the **Songbook app URL** in the popup as it is.

If it says to open a chord page first, they are on a page the clipper does not
read: it needs an individual song page on one of those two sites.

### Updating later

Run the download step again, then ask them to click the circular reload arrow on
the Songbook Clipper card at their browser's extensions page.

## 2. The iPhone Shortcut

You cannot do this part for them, because it happens on their phone. Tell them:

1. On the iPhone, open https://maxwellriess.github.io/Songbook/shortcut/ in
   **Safari**. Sending the link to themselves in a message or email is the
   easiest way to get it there.
2. Tap **Download "Clip to Songbook"**, then **Download** when Safari asks.
3. Tap the downloads arrow at the left of the address bar, then the file. (It is
   also in the Files app, under Downloads.)
4. In Shortcuts, tap **Add Shortcut**.
5. To clip: open a song in Safari, tap **Share**, then **Clip to Songbook**, and
   tap **Allow** the first time on each site.

The setup page has a fallback for building the Shortcut by hand if the button
does not work.

## 3. Sync across devices

Songs are saved only on the device they were added on until the person signs
in. Tell them:

1. Open https://maxwellriess.github.io/Songbook/
2. In the library, open **Settings and syncing** and click **Set up sync** (on a
   phone, tap the menu button at the top left first to show the library).
3. Enter their email and click **Email me a code**.
4. Type the code from the email and click **Sign in**. It can take a minute to
   arrive and may land in spam.
5. Do the same on each device, with the same email.

Songs clipped in Safari on an iPhone land in Safari's copy of Songbook. If they
also added Songbook to their home screen, that copy has separate storage, so
they should sign in to sync in both.

## Finishing

Sum up what is set up and what, if anything, is left for them to do. Mention the
**?** button at the top of Songbook's library, which opens a one-minute tour of
the app.
