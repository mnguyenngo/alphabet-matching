# Match & Learn! — Alphabet & Numbers Matching Game

A playful, kid-friendly memory card matching game built with plain HTML, CSS, and JavaScript—ready to host for free on **GitHub Pages** with zero build steps.

## Features

- **Alphabet & Numbers Modes**: Play with letters (`A–Z`) or numbers (`1–26`).
- **Configurable Pair Count (`N`)**: Choose anywhere from **2 to 26 pairs** (4 to 52 cards) with a responsive grid that adapts automatically to screen size.
- **Configurable Letter Matching**: Switch between **Uppercase (`A ↔ A`)**, **Lowercase (`a ↔ a`)**, and **Mixed Case (`A ↔ a`)**.
- **Random or In-Order Card Pick**: Draw a random subset of letters/numbers each round or play sequentially (`A, B, C...` / `1, 2, 3...`).
- **Randomized Distinct Pair Colors**: Every pair is assigned a unique, high-contrast vibrant color randomly at the start of each game so matching cards share the exact same color.
- **Settings Modal**: Clean, distraction-free game board with all configuration options tucked behind a **⚙️ Settings** modal.
- **Web Audio Sound Effects & Spoken Voice**: Synthesized flip, match chime, gentle mismatch tone, and victory fanfare with iOS/iPadOS audio unlock support, plus optional **spoken letter/number pronunciation** via the browser's Web Speech API—each with its own On/Off toggle and no external audio files required.
- **Playful 3D Flip Animations & Confetti**: Tactile cards, match pop, mismatch wiggle, live move/timer tracking, and a victory modal.

## Run Locally

Open `index.html` directly in any modern browser, or start a local static server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Host for Free on GitHub Pages

A GitHub Actions workflow (`.github/workflows/deploy.yml`) is included to automatically deploy every push to `main`.

1. Create a new repository on GitHub (public for free GitHub Pages).
2. Commit and push this repository to `main`:
   ```bash
   git add .
   git commit -m "Initial alphabet and numbers matching game"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. On GitHub, open your repository and go to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **GitHub Actions**.
5. Re-run the workflow in the **Actions** tab (or push a new commit) if needed. Your game will be live at:
   `https://<your-username>.github.io/<your-repo>/`

## License

This project is licensed under the [MIT License](LICENSE).
