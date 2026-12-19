# Tamer Abu-Shakra — personal site

A static site with no build step and no dependencies, served by GitHub Pages at https://tamerabu.github.io/.

- `index.html`, `styles.css`, `app.js`: the CV site. `app.js` runs the "Read as" lens switch, the "Ask about my work" console (answers come from a small knowledge base in the file; it makes no network calls) and the WebGL effects.
- `lumora/`: Lumora 1, a concept launch site for a fictional AI model, at https://tamerabu.github.io/lumora/. The design idea is that colour is light, and every interaction is written from scratch (WebGL, canvas, CSS). The CV case embeds its hero live with `lumora/index.html?embed`, which shows only the glass lens over the headline.
- `cv/`: the source of the two printable CVs. `assets/Tamer-Abu-Shakra-CV-AI.pdf` and `assets/Tamer-Abu-Shakra-CV-FullStack.pdf` are printed from `cv/ai.html` and `cv/fullstack.html`.
- `assets/`: screenshots, the CV PDFs and the link-preview images.

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Update a CV PDF

Edit `cv/ai.html` or `cv/fullstack.html`, open it from the local server in Chrome, and print to PDF: A4, margins none, background graphics on. Save over the matching file in `assets/`.

## Share a specific version

- `/` opens with the AI engineer lens.
- `/?lens=be` opens with the backend engineer lens, and its "Download CV" link points to the full-stack PDF.

## Deploy

GitHub Pages deploys `main` from the repository root on every push.
