# Bloom — BMW Individual

A premium, scroll-driven automotive film told entirely through **485 still frames**. Three chapters follow a BMW 3 Series through a jacaranda avenue, an M4 Competition through sakura, and an M8 Competition in a studio turntable.

> **Concept project.** This is a fictional design/development study. It is not affiliated with, endorsed by, or produced by BMW AG. BMW, M, and the roundel are trademarks of their respective owners.

## Run locally

There is no build step and no runtime CDN dependency. Serve the folder over HTTP — the canvas sequences load JPEGs via `Image`, which does not work reliably from `file://`.

```bash
# Python 3
python3 -m http.server 8080

# or, with Node
npx serve .
```

Then open <http://localhost:8080/>.

## Highlights

- **Three frame sequences:** 238 drive frames, 207 blossom frames, 40 studio frames.
- **Scroll choreography:** GSAP ScrollTrigger pinned sequences, a CSS-sticky Hanami chapter, Lenis smooth scrolling, split-text hero, captions, counters, and an animated spec chart.
- **Interaction:** studio angle + paint controls, draggable/arrow/keyboard gallery, atelier paint picker, heritage timeline, and a validated booking form with a success state.
- **Performance:** drive frames are preloaded behind the loader; blossom and studio frames lazy-load via `IntersectionObserver`.
- **Accessibility:** reduced motion via `prefers-reduced-motion` (or append `?reduce` to force it), semantic landmarks, skip link, keyboard controls, focus states, and a complete no-JavaScript static fallback.
- **Self-contained:** local fonts, local GSAP/ScrollTrigger/Lenis, no external network requests at runtime.

## Repository structure

```text
bmw-bloom/
├─ index.html              # Full semantic markup + no-JS fallback styles
├─ css/
│  ├─ base.css             # Tokens, fonts, reset, chrome, loader, hero, prologue
│  ├─ chapters.css         # Drive, captions, collection, Hanami, object, specs
│  └─ sections.css         # Gallery, atelier, heritage, booking, footer, responsive
├─ js/
│  └─ main.js              # Loader, Lenis, sequences, interactions, form, chart
├─ assets/
│  ├─ drive/               # 238 JPGs — ezgif-frame-001.jpg … 238.jpg
│  ├─ bloom/               # 207 JPGs — ezgif-frame-001.jpg … 207.jpg
│  ├─ studio/              # 40 JPGs — ezgif-frame-001.jpg … 040.jpg
│  ├─ poster/              # Static fallback / preload posters
│  └─ fonts/               # Local WOFF2 files
├─ vendor/
│  ├─ gsap.min.js
│  ├─ ScrollTrigger.min.js
│  └─ lenis.min.js
├─ tools/
│  └─ responsive-harness.html  # Optional 375px + no-JS preview utility
├─ .gitattributes
├─ .gitignore
└─ README.md
```

## Controls

- Scroll / trackpad / arrow keys move through the film.
- Gallery: drag, use the arrow buttons, or focus it and press ← / →.
- Studio: choose an angle and a paint to update the canvas and specification labels.
- Menu: open with the header toggle; `Esc` closes it.
- Add `?reduce` to the URL to preview the reduced-motion layout.

## Notes

Frame filenames are zero-padded (`ezgif-frame-001.jpg`) and are loaded in numeric order. If you replace the imagery, keep the same naming convention and frame counts or update the constants at the top of `js/main.js`.

The booking form is a front-end demo: it validates input and displays a generated reference, but sends nothing to a server.
