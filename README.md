# 🏏 The Last Over: 3D Cricket

A 3D cricket batting game that runs in the browser, styled like a TV broadcast. Pick your gap, choose to hit along the ground or over the top, time the swing, and chase the target.

**[▶ Play it here](https://shineyrbl-byte.github.io/Cricket-3D/)** · nothing to install, works on desktop and mobile.

## Features

**Batting**
- Aim anywhere from leg side to off side, and play each shot **lofted** or **along the ground**.
- Timing decides the rest: early drags the ball to leg, late slices it to off, perfect goes the distance.
- Every shot is simulated. Fielders run to where the ball will land, take or drop catches, and runs depend on how long they need.

**Bowling and rules**
- Fast balls, inswingers, outswingers, yorkers, bouncers, slower balls, off breaks and leg breaks, with a speed gun.
- Three field settings that change during the innings, shown live on the field map.
- Wides, no-balls, free hits, strike rotation, a wicket limit and umpire signals.
- Set a score or chase a target over 1, 2 or 5 overs, on Easy, Medium or Hard.

**Presentation**
- Day, sunset and night, with a drifting-cloud sky, stars and floodlights.
- Two-tier stadium with an animated crowd, flags, Mexican waves, LED boards and a working scoreboard.
- Jointed players who run up, bowl, bat, field, cross for runs and celebrate.
- Broadcast, behind-the-batter and side-on cameras, slow-motion replays, and a wagon wheel at the end.
- Crowd and bat sounds made in the browser, plus optional spoken commentary.
- Personal bests are saved on your device.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Aim | `←` `→` or `A` `D` | Drag on the field |
| Lofted / along the ground | `↑` / `↓` or `W` / `S` | **GROUND / LOFTED** button |
| Swing | `Space` or click | **SWING** button |
| Replay last boundary | `R` | ↻ |
| Change camera | `C` | 🎥 |
| Mute | `M` | 🔊 |
| Pause | `P` or `Esc` | ⏸ |

**Tip:** swing when the bar reaches the green zone, which is when the ball reaches the bat.

## Run locally

```bash
git clone https://github.com/shineyrbl-byte/Cricket-3D.git
cd Cricket-3D
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # rules and physics tests (Node 20+, no install needed)
```

It needs a web server because it uses JavaScript modules, and an internet connection because Three.js and the fonts load from a CDN.

## How it is built

```text
index.html         page, menus and scoreboard markup
style.css          layout and broadcast graphics
js/engine.js       rules, deliveries, ball physics and fielding (no graphics, fully testable)
js/game.js         game flow, controls, cameras and effects
js/stadium.js      sky, lighting, turf, stands and crowd
js/players.js      jointed players and their poses
js/audio.js        synthesised sound and commentary voice
tests/             engine tests
```

Plain JavaScript and [Three.js](https://threejs.org/), with no build step. Teams and sponsors are fictional.

## Author

**[shineyrbl-byte](https://github.com/shineyrbl-byte)**
