# 🏏 The Last Over — 3D Cricket Night

A browser-based **3D cricket batting game** built with [Three.js](https://threejs.org/). Step into a night-stadium atmosphere, face a delivery, and try to make every shot count.

> One over. Six balls. Own the night.

## 🌐 Play Online

**[Play The Last Over — 3D Cricket Night](https://shineyrbl-byte.github.io/Cricket-3D/)**

No installation is needed. Open the link in a modern browser, select **START INNINGS**, and play.

## ✨ Features

- **3D night stadium** with a cricket pitch, stands, crowd, floodlights, and stadium atmosphere.
- **Timing-based batting** — swing when the ball reaches the batting crease.
- **Variable deliveries** with changing line, height, and speed.
- **Live scoreboard** showing runs, wickets, overs, and balls remaining.
- **Shot outcomes** including dot balls, runs, boundaries, sixes, and wickets.
- **Big-hit replay** to watch your most recent four or six again.
- **Responsive controls** for desktop and mobile browsers.

## 🎮 How to Play

1. Open the game and select **START INNINGS**.
2. Watch the incoming delivery.
3. Press **Space** (desktop) or tap **SWING** (mobile) when the ball reaches you.
4. Your timing affects the result — aim for a well-timed shot.
5. Complete the six-ball over and see your final score.

| Action | Control |
|---|---|
| Swing the bat | `Space` / **SWING** button |
| Replay the last boundary | **REPLAY HIT** button / `R` |
| Start or restart | **START INNINGS** / **RESTART** |

## 🚀 Run Locally

The game is a single-page app. It imports Three.js as an ES module from jsDelivr, so an internet connection is required.

Because the browser loads JavaScript modules, run it through a local web server rather than opening the HTML file directly.

**Option 1 — Python**

```bash
git clone https://github.com/shineyrbl-byte/Cricket-3D.git
cd Cricket-3D
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

**Option 2 — VS Code**

Open the folder in VS Code and launch `index.html` using the Live Server extension.

## 🧰 Built With

- **HTML5** — page structure
- **CSS3** — responsive HUD and visual styling
- **JavaScript (ES Modules)** — game logic and animation
- **Three.js** — 3D scene, lighting, stadium, and gameplay objects
- **jsDelivr** — Three.js CDN delivery

## 📁 Project Structure

```text
Cricket-3D/
└── index.html    # Complete game: UI, styles, 3D scene, and game logic
```

## 📝 Notes

- No build step or package installation is required.
- Three.js and the Google Fonts used by the interface are loaded from external CDNs.
- Best experienced in a modern desktop or mobile browser with WebGL enabled.

## 👩‍💻 Author

**[shineyrbl-byte](https://github.com/shineyrbl-byte)**

---

If you enjoyed the game, consider giving the repository a ⭐!
