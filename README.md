# Subway Dash 3D — Django + Three.js

An original, Subway Surfers-inspired endless runner rebuilt as a **real-time 3D game**. Django serves the page, stores the session high score, and accepts score submissions; the game itself runs in the browser with Three.js and WebGL.

## Highlights

- **3D runner** — a procedurally rigged low-poly character with a full run cycle, lane-cut lean, slide, train-roof balance pose, coin/power-up reactions, landing squash and six aerial tricks (backflip, front flip, star jump, flying kick, pike and corkscrew)
- **3D obstacles** — detailed metro trains (parked and moving express), hazard-striped barricades, and low-clearance signs
- **High-speed runs** — speed builds from the starting pace to a 350 km/h top end as the run gets longer
- **Dynamic police chase** — barrier and sign mistakes bring a procedural officer and K-9 unit out behind the runner. They stay in the runner's lane, track lane changes, mirror jumps and slides, close in with every hit, and slowly fall back during a clean run. A flashlight cone, alternating shoulder beacons, a hinged-leg K-9 gallop and a lunging catch complete the pursuit.
- **Trick feedback** — each jump flashes its trick name, leaves a coloured neon wake and gives the camera a subtle impact kick
- **Neon night city** — PBR materials, a procedural environment map, dynamic lights, shadows, fog, animated sleepers, gantries and streetlights
- **Full score system** — distance × multiplier scoring, permanent mission multipliers up to ×30, timed ×2 pickup, and pre-run Score Booster
- **Modern UI** — glass HUD, responsive stage, keyboard/swipe/touch controls, pause overlays, mission progress, and a detailed result screen
- **No external game assets** — all textures, sounds and models are generated at runtime; Three.js is vendored locally

## Project structure

```text
game/
├── manage.py
├── requirements.txt
├── README.md
├── subwaygame/          # Django project settings and URLs
├── game/                # Django app, views and template
│   ├── views.py         # home + /save-score/ endpoints
│   └── templates/game/index.html
└── static/game/
    ├── css/style.css
    ├── js/
    │   ├── game.js      # engine, state machine, UI wiring
    │   ├── scoring.js   # reusable score/multiplier/mission system
    │   ├── chase.js     # police officer + K-9 chase
    │   ├── world.js     # city, track and lighting
    │   ├── player.js    # rigged 3D runner
    │   ├── obstacles.js # trains, barriers, signs, coins, power-ups
    │   ├── textures.js  # procedural canvas textures
    │   ├── geometry.js  # shared geometry helpers
    │   └── audio.js     # WebAudio sound effects
    └── vendor/three.module.min.js
```

## Live site

Play here: **https://suyoggame.onrender.com/**

## Run on Windows

1. Open this folder in VS Code (make sure `manage.py` and `requirements.txt` are visible).
2. Open a terminal in the same folder.
3. (Optional) create and activate a virtual environment:

   ```powershell
   py -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

4. Install dependencies:

   ```powershell
   py -m pip install -r requirements.txt
   ```

5. Start Django:

   ```powershell
   py manage.py runserver
   ```

6. Visit `http://127.0.0.1:8000/` in a WebGL-capable browser.

## Controls

| Action | Keyboard | Mobile |
| --- | --- | --- |
| Change lane | `←` / `→` or `A` / `D` | Swipe left/right or touch arrow buttons |
| Jump / land on train roof | `↑` / `W` / `Space` | Swipe up or tap JUMP |
| Slide under sign | `↓` / `S` | Swipe down or tap SLIDE |
| Pause / resume | `P` / `Esc` | Pause button + RESUME |
| Mute sound | Sound button | Sound button |

## Scoring

- **Score formula:** `Score = Distance Travelled × Score Multiplier`.
- **Multiplier:** starts at ×1 and increases by completing missions, up to a permanent ×30 cap.
- **Missions:** progress is tracked across runs (distance, coins, train rides, score targets). Completed missions raise the permanent multiplier.
- **×2 pickup:** a timed in-run power-up doubles the active multiplier and shows a countdown; it expires automatically.
- **Score Booster:** optional pre-run toggle that multiplies the run score by ×1.5.
- **Coins:** collecting coins adds bonus points during the run.
- **Game over:** final score, distance, multiplier, previous best, and current best are shown. High score is saved to localStorage and also POSTed to `/save-score/` for the Django session record.

## Chase system

- **Barrier and sign mistakes start the chase:** clipping one stumbles the runner instead of ending the run. The officer and K-9 appear behind the player.
- **Train crashes are final:** hitting the side or front of a train ends the run immediately; the chase unit is reset and never appears for that crash.
- **Heat meter:** the bottom-left CHASE bar shows how close the pursuit is. Every mistake adds heat; three quick mistakes let the officer catch the runner.
- **Clean running cools it down:** avoid obstacles for a while and the meter drains, the chase unit drops back, and it eventually disappears.
- **Reactions:** the officer and dog stay in the runner's lane, follow lane changes, hop after jumps, crouch during slides, and sprint harder as the heat rises.
- **Catch:** at maximum heat the pair lunges in for a game-over animation while the result screen opens.
- **Audio:** synthesized footsteps, barks, a chase-start sting and the final siren accompany the pursuit.

## Deploy to Render

The repo includes a `render.yaml` blueprint so the app can be deployed to [Render](https://render.com) in a few clicks.

### One-click deploy

1. Push this repository to GitHub (see `.gitignore` — it excludes `db.sqlite3`, virtual envs and caches).
2. In the Render dashboard, choose **New → Blueprint** and select this repository.
3. Render reads `render.yaml` and creates a **free** Python web service named `subway-dash`.
4. Deploy. Render runs the build (`pip install -r requirements.txt`, `python manage.py collectstatic --noinput`, `python manage.py migrate`) and starts the service with **gunicorn** (bound to `$PORT`).

### Manual setup

If you prefer to create the service by hand:

- **Runtime:** Python
- **Build command:** `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
- **Start command:** `gunicorn subwaygame.wsgi:application --bind 0.0.0.0:$PORT`
- **Health check path:** `/`

Environment variables (already declared in `render.yaml`):

| Key | Value |
| --- | --- |
| `PYTHON_VERSION` | `3.12.9` |
| `DJANGO_SETTINGS_MODULE` | `subwaygame.settings` |
| **SECRET_KEY** | auto-generated by Render |
| **DEBUG** | `False` |
| **ALLOWED_HOSTS** | `subway-dash.onrender.com` |
| **CSRF_TRUSTED_ORIGINS** | `https://subway-dash.onrender.com` |

### After deploy

- Visit the service URL (e.g. `https://subway-dash.onrender.com`).
- The first deploy runs migrations and collects static files automatically.
- Sessions (high scores) are stored in the local SQLite database; on the free tier the filesystem is ephemeral, so the DB resets on redeploys — move to a hosted database (e.g. Render Postgres) for persistent scores.

## Notes

- The game requires WebGL. If it is unavailable, an in-stage fallback message is shown.
- Three.js r161 is vendored at `static/game/vendor/three.module.min.js`, so no CDN is needed.
- Google Fonts are used when available; the CSS includes local fallbacks.
- This is an original learning project, not affiliated with Subway Surfers.
- For production: set a secure `SECRET_KEY`, set `DEBUG = False`, configure `ALLOWED_HOSTS`, and serve static files with `collectstatic`/a proper static host.
