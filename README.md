# Newton’s Cradle (`newton-cradle`)

A tactile, full-screen steel pendulum desk object for phones, tablets, and desktop browsers. Pull 1 to 4 mirror-polished steel spheres outward (or lift both ends with two fingers) and release to watch momentum pass through the cradle with real-time sphere-to-sphere reflections and synthesized steel clacks.

- **Zero clutter**: No parameter sliders, counters, or mode buttons on the stage. The top bar gently fades away while you play; tap empty background space (or press `Tab`, `Esc`, or `?`) anytime to bring it back.
- **Real-photo optical backdrop (`v002`)**: Import your own desk or room photo in Help (`?`)—or drag-and-drop / paste an image—to see real-time window light and surroundings reflected across the five steel spheres with seamless contact shadows on your desk, plus a lockable framing & depth-blur HUD.
- **Desktop shortcuts**: Press `1`–`4` to lift and release 1–4 spheres, `Space` or `R` to rest all spheres, `M` to toggle collision audio, `?` for Help, and `Ctrl+S` / `⌘S` to download the standalone offline HTML file.
- **100% offline & private**: Zero external runtime CDNs, images, or audio files. Language, sound preferences, and any optional imported backdrop photo stay strictly on your device (`localStorage` / `IndexedDB`) and are never uploaded anywhere.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/newton-cradle/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. If you are actively dragging spheres, reopen the app after finishing. Both modes can use their last complete copy offline. Clearing site data can remove cached versions.

To keep a version, download its offline HTML before updating. The saved file stays on that version even when connected to the internet. Keep the old file and download a new copy after updating the website.

With the page focused, use Ctrl+S, ⌘S or **? → Download offline HTML**. Open the saved file in a browser with JavaScript enabled. Download it again for updates.

For iPhone and iPad, use Safari’s Share menu and Add to Home Screen. For Android phones and tablets, open Chrome’s menu and choose Install or Add to Home screen. Launch once online to cache the app.

Automatic uses the browser’s primary language or English if unsupported. Choose from 18 languages. Only language and collision-sound preferences are saved locally.

## Version history

Open Help (?) and expand **Version history** while online. The three most recent older releases appear first. Choose **Open** to try a fixed version in a separate tab or **Download** to keep its standalone HTML. Each release has separate preferences. Your current tab and installed version stay in place.

On an authorized release, `node tools/publish.mjs` archives the previous published build and keeps the preview number. Verify the previous deployment first. To backfill a reviewed release, run `node tools/history.mjs <full-commit-id>` with its confirmed Git ID on the history of `origin/main`. Check the resulting `history/index.json`, matching HTML, license and isolated storage. Exclude unsafe versions in `tools/blocked-versions.json` and remove their files and index entries.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [the preview](http://127.0.0.1:4173/). Fill all 18 localized display names in `tools/directory-names.json` before publishing.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Product Story](docs/PRODUCT-STORY.md)
