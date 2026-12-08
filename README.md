# Dental Clinic · Esmalte Odontologia

**[View live](https://wesleymsqt.github.io/landing-odontologia/)**

Landing page for a dental clinic. **Esmalte Odontologia is a fictional client**: the clinic name, dentist, CRO numbers, address, hours and testimonials are placeholders until a real client is confirmed. No contact data is invented; the contact fields in `CONFIG` start empty. The site copy is in Brazilian Portuguese.

The hero is a procedural molar made of glass. It floats in a soft aqua halo, follows the cursor and spins when clicked. While the hero is pinned, scrolling runs an "exam": a scanner ring travels down the tooth and reveals the **dentin** under the enamel, then the dentin opens in a cross-section to show the **pulp and root canals**. A vertical list in HTML (enamel, dentin, pulp and roots) highlights the current layer and fills a progress rail, which ties the scene to the clinic's pitch (diagnosis with imaging before any treatment).

| Desktop | Mobile |
| --- | --- |
| ![Hero on desktop](assets/preview-desktop.jpg) | ![Hero on mobile](assets/preview-mobile.jpg) |

![The cross-section at the end of the hero](assets/preview-scan.jpg)

## Sections

1. **Interactive 3D hero**: "Cuidado de perto, sem pressa.", "Agendar avaliação" and "Ver tratamentos", plus the three scroll captions (enamel, dentin, pulp and roots).
2. **Type ribbon**: treatments in a slow marquee, outlined roman alternating with solid italic.
3. **Treatments**: an editorial index (prevention, fillings and root canal, whitening, veneers, implants, orthodontics). On hover the name wipes from roman to italic. Each row links to the form with the subject preselected.
4. **First appointment**: four real steps (talk, exam, written plan, treatment) on frosted-glass cards.
5. **About / differentiators**: the responsible dentist (photo or monogram fallback), a drop-cap bio, a pull quote and four differentiators.
6. **Testimonials**: experience-only quotes (illustrative), with an optional link to public Google reviews.
7. **FAQ**: native `<details>`, one open at a time.
8. **Final CTA**: form (name, subject, preferred period, message) that opens WhatsApp or e-mail with the message ready.
9. Footer with the responsible dentist's CRO line, the client's © and the "Designed & developed by wm." credit; floating WhatsApp button.

## Visual identity

Based on the user's references (glass/translucent 3D teeth with glow, elegant serif headlines mixed with italics, glassmorphism, aqua/teal on deep backgrounds). The brief asked for much stronger typography than the previous landing, so type carries the design.

- **Palette:** night petrol `#0a1c22`, porcelain `#eef2f0`, enamel aqua `#9fe3dd` (`#22696b` for text on light), champagne `#e8cfa6`, ink `#10262d`.
- **Typography:** **Newsreader** (variable, optical size 6–72, roman and italic) for headings, and **Hanken Grotesk** for text and small labels. A first pass used Bodoni Moda, but its hairlines were hard to read on Windows, so the display face moved to a lower-contrast serif. Headlines are composed in lines: a roman statement and an indented italic continuation in a second color. Fluid `clamp()` sizes on a ~1.333 scale (the hero title is also capped by viewport height so it never runs under the header), tight negative tracking at display sizes, a hanging opening quote, an italic drop cap, outlined italic step numerals and a per-letter masked reveal on the hero title.
- **Mark:** a single-stroke molar (`assets/favicon.svg`, inline `#logo-mark`) next to an italic "Esmalte" wordmark.

## Techniques

- Fully procedural tooth (no GLB). The molar, the dentin and the pulp are signed distance functions (ellipsoids, cusps, a carved fissure, tapered round cones for the roots, smooth unions) polygonized once with `MarchingCubes`, then copied into compact `BufferGeometry` objects.
- Enamel: `MeshPhysicalMaterial` with transmission, iridescence and clearcoat over a `RoomEnvironment` PMREM, plus an additive fresnel rim shader. The background gradient and halo are drawn inside WebGL so the glass has something to refract.
- The scanner is a world-space clipping plane shared by the dentin and pulp, with a glowing ring and disc that follow it. A second clipping plane cuts the dentin in half to show the pulp. Refraction is reduced while the inside is visible so the inner layers are not distorted.
- Lite mode (mobile or ≤4 CPU cores): no transmission (transparent enamel instead), lower marching-cubes resolution, fewer particles, no antialiasing.
- Lenis is synced with ScrollTrigger on a single `gsap.ticker` loop. The hero uses CSS `position: sticky` inside a 290vh section (250vh on mobile).

## Performance and accessibility

- `pixelRatio` capped at 2 (1.5 on mobile). Rendering pauses when the hero leaves the viewport or the tab is hidden.
- Tested in headless Chromium with software GL (SwiftShader, 4 cores): no console errors, the rest of the page runs at 60 FPS once the hero is off screen. The WebGL hero itself runs on the CPU there (about 12 FPS at 1440×900, 27 FPS in the mobile viewport), so measure FPS on a real GPU.
- `prefers-reduced-motion`: no Lenis, no pinning, no animation; the glass tooth renders once, on demand.
- Static fallback when WebGL is unavailable.
- `dispose()` of geometries, materials, textures, the environment map and the renderer, `ScrollTrigger.kill()` and `lenis.destroy()` on `pagehide`.
- All text is real HTML. Form, chips and FAQ work with the keyboard; visible focus rings; no horizontal overflow from 360px to 1440px.

## Advertising rules (CFO)

The copy follows the Brazilian dental council's advertising rules: the responsible dentist's name and CRO number appear in the footer, there are no prices, discounts or promotions, no promise of results, no before/after images and no superlatives ("the best"). Testimonials talk about the service, not outcomes. Before publishing a real client, confirm the final copy with the client and their CRO.

## Placeholders to fill in

Everything to edit is in [`main.js`](main.js) (`CONFIG`) and [`index.html`](index.html).

| What | Where |
| --- | --- |
| Clinic name, dentist, CRO, clinic registration | `CONFIG.clinic`, `dentist`, `cro`, `clinicReg` |
| City and opening year (hero line) | `CONFIG.city`, `since` |
| University and specialty (bio) | `CONFIG.school`, `specialty` |
| Address, hours, insurance answer | `CONFIG.address`, `hours`, `insurance` |
| WhatsApp (digits with country and area code), e-mail, Instagram | `CONFIG.whatsapp`, `email`, `instagram` |
| Google reviews link | `CONFIG.googleReviews` |
| Dentist photo | `assets/fotos/dentista.jpg`, then `CONFIG.photos = true` |
| Real, authorized testimonials | `.quotes` in `index.html`, then `CONFIG.demo = false` |
| Clinic name in meta tags and footer | `index.html` |

## Structure

```
landing-odontologia/
├── index.html      # markup, meta/OG tags, import map
├── style.css       # tokens, type system, layout, responsive rules
├── main.js         # CONFIG, Lenis + GSAP/ScrollTrigger, UI, form → WhatsApp
├── scene.js        # Three.js scene: SDF tooth, glass, scanner, particles
├── assets/         # favicon, og-image, previews, fotos/
├── .nojekyll
└── LICENSE
```

## Stack

- [Three.js](https://threejs.org/) 0.170.0 (ES modules via import map)
- [GSAP](https://gsap.com/) 3.12.5 + ScrollTrigger (UMD)
- [Lenis](https://lenis.darkroom.engineering/) 1.1.13 (UMD)
- Google Fonts: Newsreader, Hanken Grotesk

No build step. Everything loads from jsDelivr.

## Run locally

Any static server works (ES modules don't load from `file://`):

```bash
npx serve .
# or
python -m http.server 8000
```

## Deploy on GitHub Pages

1. Push to `main` in the `landing-odontologia` repository.
2. Settings → Pages → Deploy from a branch → `main` / root.
3. The site is served at `https://wesleymsqt.github.io/landing-odontologia/` (the OG image uses this absolute URL).

## License

[MIT](LICENSE). Design and development by [wm.](https://wesleymsqt.github.io/my-portfolio/)
