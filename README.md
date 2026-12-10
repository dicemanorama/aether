# Aether

**Touch the intangible.** An interactive generative-art playground by That SI Guy.

## Run locally

No dependencies or build step. Serve this directory with `python -m http.server 8000` and visit localhost:8000. Microphone requires localhost or HTTPS.

## GitHub Pages

Create a public repository named aether, push these files to its main branch, then enable GitHub Pages in Settings → Pages → Deploy from a branch → main / (root). The project uses relative URLs and can be served from a project subpath. To attach aether.thatsiguy.net, configure that custom domain in GitHub Pages, create the corresponding DNS record for your GitHub Pages host, and enable HTTPS. No DNS changes are included here.

## Explore

- Fractalverse: real-time Julia fractal rendered in GLSL.
- Liquid Light: analytic domain-warped GLSL flow field (not a physical fluid simulation).
- Gravity Garden: interactive particle dynamics over a procedural star field.
- Touch, drag, pinch, rotate, scroll and keyboard navigation.
- Optional microphone, local audio files, and procedural touch tones.
- Adaptive GPU rendering resolution, reduced-motion initial pause, palette and intensity controls.
- PNG captures and URL-based parameter sharing (not a frozen simulation state).
- Offline PWA shell after the first successful load; audio files are never cached by the app.

Microphone audio is analyzed in memory and not recorded, transmitted, or played back. No backend or analytics. Audio file selection stays local. Browser support varies; All three modes remain available via lower-resolution compatibility rendering if WebGL is unavailable. Touch tones are synthesized locally.

## Contributing

The three visual engines are implemented in app.js. The shader uses a shared uniform contract for time, audio frequency bands, touch position, energy, seed and camera parameters. Add new visual modes to the fragment shader or particle renderer and register a corresponding UI control.
