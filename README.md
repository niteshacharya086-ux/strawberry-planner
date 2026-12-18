# STRAW — Where Winds Meet Strategy Planner

Plan and present **Where Winds Meet** team strategies in your browser. STRAW is a static web app: no account, server-side service, build step, or package installation is required.

## Open the planner

### Online

Use the public GitHub Pages site:

**[Open STRAW Planner](https://niteshacharya086-ux.github.io/strawberry-planner/)**

### On Windows

1. Download the repository with **Code → Download ZIP**, then extract it.
2. Open the extracted folder.
3. Double-click `Start_Planner_Locally.cmd` and leave its window open while using the app.

The launcher opens `http://127.0.0.1:8765/` and serves the planner together with its local assets. If Windows blocks the script, open PowerShell in the project folder and run `powershell -ExecutionPolicy Bypass -File .\Start_Planner_Locally.ps1`.

### Other platforms

Serve this folder with any static HTTP server. The hosted GitHub Pages site needs no local server. Opening `index.html` directly still works for planning, but screenshot OCR loads its engine files on demand and needs an HTTP origin (the GitHub Pages site or a local server).

## What’s included

- Separate image and video map editors. Import map images and local video files, then use the playback controls while planning.
- Player rosters, team assignment, map markers, custom icons, drawing tools, labels, and screenshot roster scanning (OCR). OCR engine assets load only when screenshot scanning is first used.
- Wallpapers, themes, ambient fish and runners, and a full-screen strategy slideshow.
- Browser-local strategy storage and export/import tools.

## Data and privacy

This project has no application backend. Maps, imported media, and strategies stay in that visitor’s browser unless the visitor chooses to export or share a file. GitHub Pages serves the app files; it does not receive local media or planner data through this project. Browser storage is tied to the browser and device, so export important plans as backups before clearing site data or changing devices.

## Browser notes

Use a current version of Microsoft Edge, Chrome, or Firefox for the best experience. Local video playback depends on the browser’s supported video and audio codecs; MP4 (H.264/AAC) and WebM are common choices. OCR loads its recognition engine and language data from a public CDN, so internet access is needed when using screenshot scanning. Use a clear, well-cropped roster screenshot and review the detected fields before saving.

## Project files

```text
index.html                      Planner app
assets/                         Wallpapers, icons, characters, and sound effects
Start_Planner_Locally.cmd       Windows double-click launcher
Start_Planner_Locally.ps1       Local static file server
```

There is no build step or dependency installation. GitHub Pages publishes the root `index.html` and the `assets/` directory.

## Contributing

1. Fork the repository and make a focused change.
2. Keep asset references relative so the project works on GitHub Pages and from the local launcher.
3. Before opening a pull request, check the changed feature in a current browser and confirm the image and video editors still work independently.

## License and game artwork

No software license is included. Public access to this repository does not grant permission to reuse or redistribute its code or artwork. Ask the project owner before reuse. *Where Winds Meet* and its game materials belong to their respective owners. Confirm you have redistribution rights for media you add to the repository.

## Sound credits

The project owner supplied the included ambient audio files: fish-catch meow (`assets/cat-cute-meow.mp3`), runner sound (`assets/runner-running.mp3`), and duck call (`assets/duck-calling.mp3`).
