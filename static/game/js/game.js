import * as THREE from "three";
import { createWorld } from "./world.js";
import { createPlayer } from "./player.js";
import {
    createTrain,
    createBarrier,
    createSign,
    createCoin,
    createMultiplierToken,
    TRAIN_VARIANTS,
} from "./obstacles.js";
import { glowTexture } from "./textures.js";
import { createBlobShadow } from "./geometry.js";
import { Sound } from "./audio.js";
import { createChase } from "./chase.js";
import { ScoreSystem, formatMultiplier, formatNumber, DOUBLE_DURATION } from "./scoring.js";

/* ------------------------------------------------------------------ *
 *  Subway Dash 3D — engine, state machine and UI wiring.
 * ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);

const canvas = $("gameCanvas");
const stage = $("stage");
const scoreEl = $("score");
const coinsEl = $("coins");
const bestEl = $("best-score");
const heroBestEl = $("hero-best");
const bestCardEl = $("bestScoreCard");
const speedFillEl = $("speedFill");
const speedValueEl = $("speedValue");
const recordFillEl = $("recordFill");
const startOverlay = $("startOverlay");
const pauseOverlay = $("pauseOverlay");
const gameOverOverlay = $("gameOverOverlay");
const finalScoreEl = $("finalScore");
const finalCoinsEl = $("finalCoins");
const finalDistanceEl = $("finalDistance");
const finalMultiplierEl = $("finalMultiplier");
const finalPreviousBestEl = $("finalPreviousBest");
const finalBestEl = $("finalBest");
const newBestBadge = $("newBestBadge");
const boosterResultEl = $("boosterResult");
const soundBtn = $("soundBtn");
const soundIcon = $("soundIcon");
const pauseBtn = $("pauseBtn");
const webglFallback = $("webglFallback");
const scoreChip = $("scoreChip");
const multiplierEl = $("multiplierValue");
const multiplierTagEl = $("multiplierTag");
const doubleTimerEl = $("doubleTimer");
const doubleClockEl = $("doubleClock");
const hudBoosterEl = $("hudBooster");
const missionListEl = $("missionList");
const missionsDoneEl = $("missionsDone");
const permanentMultiplierRailEl = $("permanentMultiplierRail");
const boosterBtn = $("boosterBtn");
const boosterTextEl = $("boosterText");
const missionToast = $("missionToast");
const missionToastText = $("missionToastText");
const trickCallout = $("trickCallout");
const trickCalloutText = $("trickCalloutText");
const chaseHud = $("chaseHud");
const chaseFill = $("chaseFill");
const chaseState = $("chaseState");

const TRICK_LABELS = {
    backflip: "BACKFLIP",
    frontflip: "FRONT FLIP",
    star: "STAR JUMP",
    kick: "FLYING KICK",
    pike: "PIKE",
    corkscrew: "CORKSCREW",
};
const TRICK_TRAIL_COLORS = {
    backflip: 0x38bdf8,
    frontflip: 0x22c55e,
    star: 0xf59e0b,
    kick: 0xf97316,
    pike: 0xa78bfa,
    corkscrew: 0x06b6d4,
};
let trickTimer = 0;

function showTrickCallout(style) {
    if (!trickCallout || !trickCalloutText) return;
    trickCalloutText.textContent = TRICK_LABELS[style] || "AERIAL";
    trickCallout.classList.remove("show");
    // Force a reflow so repeated jumps restart the pop animation.
    void trickCallout.offsetWidth;
    trickCallout.classList.add("show");
    window.clearTimeout(trickTimer);
    trickTimer = window.setTimeout(() => trickCallout.classList.remove("show"), 780);
}

const LANES = [-2.5, 0, 2.5];
const PLAYER_Z = 3.2; // default player anchor; actual z may shift while riding a moving train
const SPAWN_Z = -120;
const DESPAWN_Z = 16;
const BASE_SPEED = 16;
const MAX_SPEED = 47;
const SPEED_DISPLAY_MAX = 350;
const SLIDE_DURATION = 0.72;
const PLAYER_BASE_Y = 0.12;
const JUMP_VELOCITY = 11.8;
const GRAVITY = 30;
const TRAIN_VAULT_HEIGHT = 1.15;
const TRAIN_SUPPORT_X = 1.18;
const COIN_PICKUP_HEIGHT = 1.85;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const damp = (current, target, lambda, dt) =>
    THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
const canVibrate = () =>
    typeof navigator.vibrate === "function" &&
    (!navigator.userActivation || navigator.userActivation.hasBeenActive);
const parseScore = (text) => Number.parseInt(String(text).replace(/[^\d]/g, ""), 10) || 0;

/* ---------- Renderer ---------- */
let renderer;
try {
    renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
        stencil: false,
    });
} catch (error) {
    webglFallback.classList.remove("hidden");
    throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 420);
camera.position.set(0, 5.4, 13);

const world = createWorld(renderer, scene);

const player = createPlayer();
player.root.position.set(0, PLAYER_BASE_Y, PLAYER_Z);
scene.add(player.root);

const chase = createChase();
scene.add(chase.group);

const glowMap = glowTexture();
const playerShadow = createBlobShadow(glowMap, 1.9, 3.4, 0.55);
playerShadow.position.set(0, 0.11, PLAYER_Z);
scene.add(playerShadow);

/* ---------- Score system ---------- */
const scoreSystem = new ScoreSystem();
const initialBest = Math.max(
    parseScore(bestEl.textContent),
    parseScore(heroBestEl.textContent),
    scoreSystem.highScore
);
scoreSystem.seedHighScore(initialBest);

/* ---------- Particles ---------- */
const particles = [];
for (let i = 0; i < 80; i++) {
    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: glowMap,
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    sprite.visible = false;
    scene.add(sprite);
    particles.push({ sprite, life: 0, max: 1, vx: 0, vy: 0, vz: 0, base: 0.1 });
}
let particleCursor = 0;

function emitBurst(x, y, z, count, color) {
    for (let i = 0; i < count; i++) {
        const particle = particles[particleCursor];
        particleCursor = (particleCursor + 1) % particles.length;

        particle.max = 0.4 + Math.random() * 0.45;
        particle.life = particle.max;
        particle.vx = (Math.random() - 0.5) * 5.5;
        particle.vy = 1.1 + Math.random() * 3.4;
        particle.vz = (Math.random() - 0.5) * 5.5;
        particle.base = 0.08 + Math.random() * 0.16;

        particle.sprite.visible = true;
        particle.sprite.position.set(
            x + (Math.random() - 0.5) * 0.5,
            y + (Math.random() - 0.5) * 0.35,
            z + (Math.random() - 0.5) * 0.5
        );
        particle.sprite.material.color.setHex(color);
        particle.sprite.material.opacity = 1;
        particle.sprite.scale.setScalar(particle.base);
    }
}

function updateParticles(dt) {
    for (const particle of particles) {
        if (particle.life <= 0) continue;
        particle.life -= dt;
        if (particle.life <= 0) {
            particle.sprite.visible = false;
            continue;
        }
        particle.vy -= 8 * dt;
        particle.sprite.position.x += particle.vx * dt;
        particle.sprite.position.y += particle.vy * dt;
        particle.sprite.position.z += particle.vz * dt;

        const k = particle.life / particle.max;
        particle.sprite.material.opacity = k * k;
        particle.sprite.scale.setScalar(particle.base * (0.55 + k * 0.9));
    }
}

/* ---------- State ---------- */
const game = {
    mode: "menu",
    lane: 1,
    speed: 0,
    distance: 0,
    score: 0,
    coins: 0,
    height: 0,
    vy: 0,
    grounded: true,
    onTrain: null,
    rideCooldown: 0,
    slideT: 0,
    obstacleTimer: 1.1,
    coinTimer: 1.4,
    powerupTimer: 9,
    missionTimer: 0.5,
    shake: 0,
    elapsed: 0,
    best: initialBest,
    boosterArmed: false,
    missionSignature: "",
    invulnT: 0,
    recoverPenalty: 0,
    mistakeFreeT: 0,
    chaseStepTimer: 0,
    barkTimer: 0,
};

let obstacles = [];
let coins = [];
let powerups = [];
let scoreFlashTimer = 0;
let missionToastTimer = 0;

function disposeGroup(group) {
    group.traverse((object) => {
        if (object.isMesh && object.geometry && !object.geometry.userData.shared) {
            object.geometry.dispose();
        }
    });
}

function clearEntities() {
    for (const obstacle of obstacles) {
        scene.remove(obstacle.group);
        disposeGroup(obstacle.group);
    }
    for (const coin of coins) {
        scene.remove(coin.group);
        disposeGroup(coin.group);
    }
    for (const powerup of powerups) {
        scene.remove(powerup.group);
        disposeGroup(powerup.group);
    }
    obstacles = [];
    coins = [];
    powerups = [];
    game.onTrain = null;
}

/* ---------- HUD ---------- */
const hudCache = {
    score: "",
    coins: -1,
    best: -1,
    speed: "",
    record: "",
    multiplier: "",
    double: "",
    booster: "",
    chaseOn: null,
    chaseHeat: -1,
    chaseLabel: "",
};

function triggerScoreFlash() {
    scoreChip.classList.remove("is-flash");
    // Restart the CSS animation without adding another animation loop.
    void scoreChip.offsetWidth;
    scoreChip.classList.add("is-flash");
    window.clearTimeout(scoreFlashTimer);
    scoreFlashTimer = window.setTimeout(() => scoreChip.classList.remove("is-flash"), 380);
}

function updateHud() {
    const shownScore = game.mode === "playing" ? scoreSystem.displayScore : game.score;
    const scoreText = String(Math.max(0, Math.floor(shownScore))).padStart(6, "0");
    if (hudCache.score !== scoreText) {
        scoreEl.textContent = scoreText;
        hudCache.score = scoreText;
    }

    if (hudCache.coins !== game.coins) {
        coinsEl.textContent = String(game.coins);
        hudCache.coins = game.coins;
    }

    if (hudCache.best !== game.best) {
        const bestText = formatNumber(game.best);
        bestEl.textContent = bestText;
        heroBestEl.textContent = bestText;
        bestCardEl.textContent = bestText;
        finalBestEl.textContent = bestText;
        hudCache.best = game.best;
    }

    const speedPercent = clamp(
        (game.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED),
        0,
        1
    ) * 100;
    const speedKey = speedPercent.toFixed(0);
    if (hudCache.speed !== speedKey) {
        speedFillEl.style.width = `${speedPercent.toFixed(1)}%`;
        speedValueEl.textContent = String(
            Math.round(game.speed * (SPEED_DISPLAY_MAX / MAX_SPEED))
        );
        hudCache.speed = speedKey;
    }

    const record = game.best > 0
        ? Math.min(100, (game.score / game.best) * 100)
        : game.score > 0 ? 100 : 0;
    const recordKey = record.toFixed(0);
    if (hudCache.record !== recordKey) {
        recordFillEl.style.width = `${record.toFixed(1)}%`;
        hudCache.record = recordKey;
    }

    const multiplierText = `×${formatMultiplier(scoreSystem.activeMultiplier)}`;
    if (hudCache.multiplier !== multiplierText) {
        multiplierEl.textContent = multiplierText;
        permanentMultiplierRailEl.textContent = `×${scoreSystem.permanentMultiplier}`;
        hudCache.multiplier = multiplierText;
    }

    const doubleKey = scoreSystem.doubleActive
        ? `×2 ${Math.ceil(scoreSystem.doubleTimer)}`
        : "";
    if (hudCache.double !== doubleKey) {
        doubleTimerEl.classList.toggle("hidden", !scoreSystem.doubleActive);
        scoreChip.classList.toggle("is-doubled", scoreSystem.doubleActive);
        multiplierTagEl.textContent = scoreSystem.doubleActive ? "DOUBLE ACTIVE" : "MULTIPLIER";
        if (scoreSystem.doubleActive) {
            doubleClockEl.textContent = `${Math.ceil(scoreSystem.doubleTimer)}s`;
        }
        hudCache.double = doubleKey;
    }

    const boosterOn = game.mode === "playing" && scoreSystem.boosterMultiplier > 1;
    const boosterKey = boosterOn ? "on" : "off";
    if (hudCache.booster !== boosterKey) {
        hudBoosterEl.classList.toggle("hidden", !boosterOn);
        hudCache.booster = boosterKey;
    }

    // Pursuit heat meter. Hidden until the first mistake starts the chase.
    const heat = chase.getHeat();
    const chaseOn = game.mode === "playing" && heat > 0.01;
    if (hudCache.chaseOn !== chaseOn) {
        chaseHud.classList.toggle("hidden", !chaseOn);
        hudCache.chaseOn = chaseOn;
    }
    if (chaseOn) {
        const heatPercent = Math.round(clamp(heat, 0, 1) * 100);
        if (hudCache.chaseHeat !== heatPercent) {
            chaseFill.style.width = `${heatPercent}%`;
            hudCache.chaseHeat = heatPercent;
        }
        chaseHud.classList.toggle("is-hot", heat >= 0.55);
        chaseHud.classList.toggle("is-critical", heat >= 0.82);

        const chaseLabel = heat >= 0.82
            ? "CRITICAL"
            : heat >= 0.55 ? "CLOSING"
            : heat >= 0.3 ? "ALERT"
            : "CLEAR";
        if (hudCache.chaseLabel !== chaseLabel) {
            chaseState.textContent = chaseLabel;
            hudCache.chaseLabel = chaseLabel;
        }
    }
}

function missionIcon(type) {
    if (type === "distance") return "🏁";
    if (type === "coins") return "🪙";
    if (type === "rides") return "🚆";
    return "⭐";
}

function renderMissions() {
    const missions = scoreSystem.getMissionProgress(3);
    const signature = missions
        .map((mission) => `${mission.id}:${mission.current}`)
        .join("|") + `|${scoreSystem.state.completed.length}`;
    if (signature === game.missionSignature) return;
    game.missionSignature = signature;

    missionListEl.replaceChildren();
    if (missions.length === 0) {
        const empty = document.createElement("li");
        empty.className = "mission-empty";
        empty.textContent = "All missions complete. Maximum ×30 multiplier unlocked.";
        missionListEl.append(empty);
    } else {
        for (const mission of missions) {
            const item = document.createElement("li");
            const icon = document.createElement("span");
            icon.className = "mission-icon";
            icon.textContent = missionIcon(mission.type);

            const copy = document.createElement("div");
            const title = document.createElement("b");
            title.textContent = mission.title;
            const detail = document.createElement("small");
            detail.textContent =
                `${formatNumber(mission.current)} / ${formatNumber(mission.target)} ${mission.unit}`;

            const meter = document.createElement("div");
            meter.className = "mission-meter";
            const fill = document.createElement("i");
            fill.style.width = `${(mission.progress * 100).toFixed(1)}%`;
            meter.append(fill);

            copy.append(title, detail, meter);
            item.append(icon, copy);
            missionListEl.append(item);
        }
    }

    missionsDoneEl.textContent =
        `${scoreSystem.state.completed.length} / 29 COMPLETE`;
    permanentMultiplierRailEl.textContent = `×${scoreSystem.permanentMultiplier}`;
}

function showMissionToast(completed) {
    if (completed.length === 0) return;
    missionToastText.textContent = completed.length === 1
        ? completed[0].title
        : `${completed.length} missions complete`;
    missionToast.classList.remove("hidden");
    window.clearTimeout(missionToastTimer);
    missionToastTimer = window.setTimeout(() => {
        missionToast.classList.add("hidden");
    }, 3600);
}

function syncBoosterUi() {
    boosterBtn.setAttribute("aria-pressed", String(game.boosterArmed));
    boosterTextEl.textContent = game.boosterArmed
        ? "On · ×1.5 score this run"
        : "Off · standard scoring";
}

/* ---------- Overlay / state transitions ---------- */
function showOnly(overlay) {
    for (const item of [startOverlay, pauseOverlay, gameOverOverlay]) {
        item.classList.toggle("hidden", item !== overlay);
    }
}

function clearChaseHud() {
    if (chaseHud) {
        chaseHud.classList.add("hidden");
        chaseHud.classList.remove("is-hot", "is-critical");
    }
    if (chaseFill) chaseFill.style.width = "0%";
    if (chaseState) chaseState.textContent = "CLEAR";
    hudCache.chaseOn = null;
    hudCache.chaseHeat = -1;
    hudCache.chaseLabel = "";
}

function resetPlayer() {
    game.lane = 1;
    game.slideT = 0;
    game.height = 0;
    game.vy = 0;
    game.grounded = true;
    game.rideCooldown = 0;
    game.onTrain = null;
    game.jumpTrailTimer = 0;
    game.invulnT = 0;
    game.recoverPenalty = 0;
    game.mistakeFreeT = 0;
    game.chaseStepTimer = 0;
    game.barkTimer = 0;
    player.root.position.set(0, PLAYER_BASE_Y, PLAYER_Z);
    player.root.rotation.set(0, 0, 0);
    if (trickCallout) trickCallout.classList.remove("show");
    clearChaseHud();
    player.resetPose();
    chase.reset();
}

function startRun() {
    Sound.unlock();
    clearEntities();
    resetPlayer();
    scoreSystem.startRun({ booster: game.boosterArmed });
    game.mode = "playing";
    game.speed = BASE_SPEED;
    game.distance = 0;
    game.score = 0;
    game.coins = 0;
    game.obstacleTimer = 1.05;
    game.coinTimer = 1.3;
    game.powerupTimer = 8 + Math.random() * 4;
    game.missionTimer = 0.35;
    game.shake = 0;
    game.missionSignature = "";
    showOnly(null);
    hudCache.best = -1;
    hudCache.multiplier = "";
    hudCache.double = "";
    hudCache.booster = "";
    syncBoosterUi();
    renderMissions();
    updateHud();
    Sound.start();
}

function toMenu() {
    clearEntities();
    resetPlayer();
    scoreSystem.active = false;
    scoreSystem.doubleTimer = 0;
    scoreSystem.boosterMultiplier = 1;
    game.mode = "menu";
    game.speed = 0;
    game.distance = 0;
    game.score = 0;
    game.coins = 0;
    game.shake = 0;
    game.missionSignature = "";
    showOnly(startOverlay);
    hudCache.best = -1;
    hudCache.multiplier = "";
    hudCache.double = "";
    hudCache.booster = "";
    syncBoosterUi();
    renderMissions();
    updateHud();
}

function setPaused(paused) {
    if (paused && game.mode === "playing") {
        game.mode = "paused";
        pauseOverlay.classList.remove("hidden");
    } else if (!paused && game.mode === "paused") {
        game.mode = "playing";
        pauseOverlay.classList.add("hidden");
    }
}

function togglePause() {
    if (game.mode === "playing") setPaused(true);
    else if (game.mode === "paused") setPaused(false);
}

/**
 * A collision is now a recoverable mistake: the inspector and K-9 burst out
 * behind the runner, one step closer every time. Three mistakes and they catch
 * the runner; a clean stretch of running lets them fall back again.
 */
function registerMistake(obstacle) {
    if (game.mode !== "playing" || game.invulnT > 0) return false;

    const wasClear = chase.getHeat() <= 0.01;
    const result = chase.mistake();

    if (obstacle) {
        obstacle.cleared = true;
        obstacle.ignoreUntil = game.elapsed + 1.2;
    }

    game.invulnT = 0.9;
    game.recoverPenalty = Math.min(4.2, game.recoverPenalty + 2.8);
    game.mistakeFreeT = 0;
    game.shake = Math.max(game.shake, 0.58);
    game.chaseStepTimer = 0;
    game.barkTimer = 0.7;

    emitBurst(
        player.root.position.x,
        PLAYER_BASE_Y + game.height + 0.75,
        player.root.position.z,
        14,
        0xef4444
    );
    Sound.stumble();
    if (wasClear) Sound.chaseStart();
    Sound.bark();
    if (canVibrate()) navigator.vibrate(result.caught ? 130 : 45);

    if (result.caught) {
        endRun(true);
        return true;
    }
    return false;
}

function endRun(caughtByChase = true) {
    if (game.mode !== "playing") return;

    game.mode = "over";
    game.shake = 0.95;
    game.slideT = 0;
    game.vy = 0;
    game.grounded = true;

    if (game.onTrain) {
        game.onTrain.rideLock = false;
        game.onTrain.ignoreUntil = game.elapsed + 0.8;
        game.onTrain = null;
    }

    const result = scoreSystem.endRun();
    scoreSystem.doubleTimer = 0;

    game.score = result.score;
    game.coins = result.coins;
    game.distance = result.distance;
    game.best = Math.max(game.best, result.highScore);

    finalScoreEl.textContent = formatNumber(result.score);
    finalCoinsEl.textContent = formatNumber(result.coins);
    finalDistanceEl.textContent = formatNumber(result.distance);
    finalMultiplierEl.textContent = `×${formatMultiplier(result.totalMultiplier)}`;
    finalPreviousBestEl.textContent = formatNumber(result.previousHighScore);
    finalBestEl.textContent = formatNumber(result.highScore);
    newBestBadge.classList.toggle("hidden", !result.isNewBest);
    boosterResultEl.classList.toggle("hidden", result.boosterMultiplier <= 1);
    boosterResultEl.textContent = result.boosterMultiplier > 1
        ? `Score Booster ×${formatMultiplier(result.boosterMultiplier)} applied`
        : "";

    hudCache.best = -1;
    hudCache.multiplier = "";
    hudCache.double = "";
    hudCache.booster = "";
    renderMissions();
    updateHud();

    emitBurst(player.root.position.x, PLAYER_BASE_Y + game.height + 1.1, PLAYER_Z, 28, 0xf87171);
    emitBurst(player.root.position.x, PLAYER_BASE_Y + game.height + 0.5, PLAYER_Z, 12, 0xfbbf24);
    Sound.crash();
    if (caughtByChase) {
        Sound.siren();
        Sound.caught();
        Sound.bark();
    }
    if (canVibrate()) navigator.vibrate(150);

    saveScore(result.score, result.coins);

    window.setTimeout(() => {
        if (game.mode === "over") gameOverOverlay.classList.remove("hidden");
    }, 540);
}

async function saveScore(score, collectedCoins) {
    const token = document.querySelector("[name=csrfmiddlewaretoken]")?.value;
    if (!token) return;

    try {
        const response = await fetch("/save-score/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": token,
            },
            body: JSON.stringify({ score, coins: collectedCoins }),
        });
        const data = await response.json();
        if (data.ok) {
            const serverBest = Number(data.high_score) || 0;
            game.best = Math.max(game.best, serverBest);
            scoreSystem.seedHighScore(serverBest);
            finalBestEl.textContent = formatNumber(game.best);
            hudCache.best = -1;
            updateHud();
        }
    } catch (error) {
        console.warn("Could not save score:", error);
    }
}

/* ---------- Spawning ---------- */
function pickObstacleType() {
    const roll = Math.random();
    if (game.distance < 90) return roll < 0.6 ? "barrier" : "sign";
    if (roll < 0.4) return "barrier";
    if (roll < 0.68) return "sign";
    return "train";
}

function spawnObstacle(lane, type, z) {
    let asset;
    if (type === "train") {
        const moving = Math.random() < (game.distance < 180 ? 0.28 : 0.42);
        asset = createTrain(Math.floor(Math.random() * TRAIN_VARIANTS), { moving });
    } else if (type === "sign") {
        asset = createSign();
    } else {
        asset = createBarrier();
    }

    asset.group.position.set(LANES[lane], 0.1, z);
    scene.add(asset.group);

    obstacles.push({
        group: asset.group,
        halfDepth: asset.halfDepth,
        roofHeight: asset.roofHeight || 0,
        type: asset.type,
        lane,
        moving: !!asset.moving,
        extraSpeed: asset.moving ? 8 + Math.random() * 6 : 0,
        wheels: asset.wheels || [],
        rideLock: false,
        ridden: false,
        cleared: false,
        ignoreUntil: 0,
    });
}

function spawnWave() {
    const freeLane = Math.floor(Math.random() * 3);
    const blocked = [0, 1, 2].filter((lane) => lane !== freeLane);
    const z = SPAWN_Z - Math.random() * 8;
    const doubleChance = 0.18 + Math.min(0.16, game.distance / 5200);

    if (Math.random() < doubleChance) {
        blocked.forEach((lane) => spawnObstacle(lane, pickObstacleType(), z));
    } else {
        const lane = blocked[Math.floor(Math.random() * blocked.length)];
        spawnObstacle(lane, pickObstacleType(), z);
    }
}

function spawnCoinRow() {
    const lane = Math.floor(Math.random() * 3);
    const count = 5 + Math.floor(Math.random() * 3);
    const startZ = SPAWN_Z + Math.random() * 12;

    for (let i = 0; i < count; i++) {
        const coin = createCoin();
        coin.group.position.set(LANES[lane], 1.05, startZ - i * 2.05);
        scene.add(coin.group);
        coins.push({
            group: coin.group,
            lane,
            baseY: 1.05 + Math.sin(i * 0.55) * 0.1,
            phase: coin.phase,
            spin: Math.random() * Math.PI * 2,
            taken: false,
        });
    }
}

function spawnPowerup() {
    const lane = Math.floor(Math.random() * 3);
    const powerup = createMultiplierToken();
    powerup.group.position.set(LANES[lane], 1.05, SPAWN_Z - Math.random() * 16);
    scene.add(powerup.group);
    powerups.push({
        group: powerup.group,
        lane,
        baseY: 1.05,
        phase: powerup.phase,
        spin: Math.random() * Math.PI * 2,
        taken: false,
    });
    game.powerupTimer = 15 + Math.random() * 9;
}

/* ---------- Train support ---------- */
function roofHeightOf(obstacle) {
    return obstacle.group.position.y + obstacle.roofHeight;
}

function sameLaneAsPlayer(obstacle) {
    return Math.abs(player.root.position.x - LANES[obstacle.lane]) < TRAIN_SUPPORT_X;
}

function mountTrain(obstacle) {
    if (game.onTrain && game.onTrain !== obstacle) {
        game.onTrain.rideLock = false;
        game.onTrain.ignoreUntil = game.elapsed + 0.8;
    }

    game.onTrain = obstacle;
    obstacle.rideLock = true;
    obstacle.ignoreUntil = 0;

    // Keep the player centered on the roof while riding (including moving trains).
    const targetZ = PLAYER_Z - obstacle.halfDepth * 0.55;
    obstacle.group.position.z = Math.min(obstacle.group.position.z, targetZ);
    player.root.position.z = targetZ;

    game.height = roofHeightOf(obstacle);
    game.vy = 0;
    game.grounded = true;
    game.rideCooldown = 0.55;
    player.land();

    if (!obstacle.ridden) {
        obstacle.ridden = true;
        scoreSystem.recordTrainRide();
        triggerScoreFlash();
        Sound.ride();
        emitBurst(player.root.position.x, PLAYER_BASE_Y + game.height, player.root.position.z, 10, 0x22c55e);
    }
}

function releaseTrain(obstacle, cooldown = 0.75) {
    if (!obstacle) return;
    obstacle.rideLock = false;
    obstacle.ignoreUntil = game.elapsed + cooldown;
    // Return to normal run depth when leaving a train roof.
    player.root.position.z = PLAYER_Z;
}

function updateVertical(dt) {
    if (game.onTrain) {
        const train = game.onTrain;
        const supported =
            sameLaneAsPlayer(train) &&
            Math.abs(train.group.position.z - player.root.position.z) < train.halfDepth + 0.15;
        if (supported) {
            game.height = roofHeightOf(train);
            game.vy = 0;
            game.grounded = true;
            // Stay locked to the moving roof; dismounting restores PLAYER_Z.
            player.root.position.z = clamp(
                train.group.position.z - train.halfDepth * 0.55,
                PLAYER_Z - 5.5,
                PLAYER_Z + 1.2
            );
            return;
        }
        releaseTrain(train, 0.7);
        game.onTrain = null;
        game.grounded = false;
        game.vy = Math.min(game.vy, 0);
    }

    if (game.grounded) return;

    game.vy -= GRAVITY * dt;
    game.height += game.vy * dt;

    if (game.height <= 0) {
        game.height = 0;
        game.vy = 0;
        game.grounded = true;
        player.land();
        emitBurst(
            player.root.position.x,
            PLAYER_BASE_Y + 0.08,
            player.root.position.z,
            7,
            0xe2e8f0
        );
        Sound.land();
    }
}

/* ---------- Gameplay update ---------- */
function updateGame(dt) {
    const travelled = game.speed * dt;
    game.distance += travelled;
    scoreSystem.addDistance(travelled);

    if (game.invulnT > 0) game.invulnT = Math.max(0, game.invulnT - dt);
    if (game.recoverPenalty > 0) {
        game.recoverPenalty = Math.max(0, game.recoverPenalty - dt * 4.6);
    }
    game.mistakeFreeT += dt;

    game.speed = clamp(
        BASE_SPEED + game.distance * 0.035 - game.recoverPenalty,
        BASE_SPEED - 3.2,
        MAX_SPEED
    );

    if (game.slideT > 0) game.slideT = Math.max(0, game.slideT - dt);
    if (game.rideCooldown > 0) game.rideCooldown = Math.max(0, game.rideCooldown - dt);

    game.obstacleTimer -= dt;
    if (game.obstacleTimer <= 0) {
        spawnWave();
        game.obstacleTimer =
            Math.max(0.82, 1.55 - game.distance * 0.0011) + Math.random() * 0.3;
    }

    game.coinTimer -= dt;
    if (game.coinTimer <= 0) {
        spawnCoinRow();
        game.coinTimer = 2 + Math.random() * 1.7;
    }

    game.powerupTimer -= dt;
    if (game.powerupTimer <= 0) spawnPowerup();

    const dz = game.speed * dt;
    const playerX = player.root.position.x;

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];

        if (!obstacle.rideLock) {
            obstacle.group.position.z += dz;
            if (obstacle.type === "train" && obstacle.extraSpeed) {
                obstacle.group.position.z += obstacle.extraSpeed * dt;
            }
        }

        if (obstacle.type === "train" && obstacle.wheels.length) {
            const wheelRate = obstacle.rideLock
                ? game.speed * 0.35
                : game.speed + obstacle.extraSpeed;
            for (const wheel of obstacle.wheels) {
                wheel.rotation.y -= wheelRate * dt * 2.4;
            }
        }

        const sameLane = sameLaneAsPlayer(obstacle);
        const nearPlayer = Math.abs(obstacle.group.position.z - player.root.position.z) <
            obstacle.halfDepth + 0.65;
        const ignoring = obstacle.ignoreUntil > game.elapsed;

        if (
            !obstacle.cleared &&
            !ignoring &&
            sameLane &&
            nearPlayer &&
            (obstacle.type === "train" || game.invulnT <= 0)
        ) {
            if (obstacle.type === "train") {
                const roof = roofHeightOf(obstacle);
                const canVault =
                    game.height > TRAIN_VAULT_HEIGHT &&
                    (game.onTrain === null || game.onTrain === obstacle || game.height >= roof - 0.45);
                const canLandOnRoof = game.height >= roof - 0.45;

                if (obstacle === game.onTrain) {
                    // The ridden train is always safe while the player is on it.
                } else if (canLandOnRoof || canVault) {
                    mountTrain(obstacle);
                } else {
                    // Hitting a train is a hard crash: end the run immediately
                    // and make sure the chase unit never appears for it.
                    clearChaseHud();
                    chase.reset();
                    endRun(false);
                    return;
                }
            } else {
                const safe =
                    game.height > 2.5 ||
                    (obstacle.type === "barrier" && game.height > 0.95) ||
                    (obstacle.type === "sign" && game.slideT > 0);
                if (safe) {
                    obstacle.cleared = true;
                } else if (registerMistake(obstacle)) {
                    return;
                }
            }
        }

        if (!obstacle.rideLock && obstacle.group.position.z - obstacle.halfDepth > DESPAWN_Z) {
            scene.remove(obstacle.group);
            disposeGroup(obstacle.group);
            obstacles.splice(i, 1);
        }
    }

    updateVertical(dt);

    for (let i = coins.length - 1; i >= 0; i--) {
        const coin = coins[i];
        coin.group.position.z += dz;
        coin.spin += dt;
        coin.group.rotation.y = coin.spin * 3.2;
        coin.group.position.y =
            coin.baseY + Math.sin(game.elapsed * 2.4 + coin.phase) * 0.08;

        if (
            !coin.taken &&
            game.height < COIN_PICKUP_HEIGHT &&
            Math.abs(coin.group.position.z - player.root.position.z) < 1.15 &&
            Math.abs(coin.group.position.x - playerX) < 1.15
        ) {
            coin.taken = true;
            coin.group.visible = false;
            game.coins += 1;
            scoreSystem.collectCoin();
            triggerScoreFlash();
            player.coinFlair();
            emitBurst(coin.group.position.x, coin.group.position.y, player.root.position.z, 9, 0xfbbf24);
            Sound.coin();
            if (canVibrate()) navigator.vibrate(8);
        }

        if (coin.taken || coin.group.position.z > DESPAWN_Z) {
            scene.remove(coin.group);
            disposeGroup(coin.group);
            coins.splice(i, 1);
        }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
        const powerup = powerups[i];
        powerup.group.position.z += dz;
        powerup.spin += dt;
        powerup.group.rotation.y = powerup.spin * 2.2;
        powerup.group.position.y =
            powerup.baseY + Math.sin(game.elapsed * 2.1 + powerup.phase) * 0.12;

        if (
            !powerup.taken &&
            game.height < COIN_PICKUP_HEIGHT &&
            Math.abs(powerup.group.position.z - player.root.position.z) < 1.25 &&
            Math.abs(powerup.group.position.x - playerX) < 1.25
        ) {
            powerup.taken = true;
            powerup.group.visible = false;
            scoreSystem.activateDouble(DOUBLE_DURATION);
            triggerScoreFlash();
            player.powerFlair();
            emitBurst(powerup.group.position.x, powerup.group.position.y, player.root.position.z, 20, 0x38bdf8);
            Sound.powerup();
            if (canVibrate()) navigator.vibrate(30);
        }

        if (powerup.taken || powerup.group.position.z > DESPAWN_Z) {
            scene.remove(powerup.group);
            disposeGroup(powerup.group);
            powerups.splice(i, 1);
        }
    }

    game.missionTimer -= dt;
    if (game.missionTimer <= 0) {
        game.missionTimer = 0.4;
        const completed = scoreSystem.evaluateMissions();
        if (completed.length > 0) {
            showMissionToast(completed);
            triggerScoreFlash();
            Sound.mission();
        }
        renderMissions();
    }

    scoreSystem.update(dt);
    game.score = scoreSystem.score;
}

/* ---------- Chase ambience ---------- */
function updateChaseAudio(dt) {
    if (game.mode !== "playing") return;
    const heat = chase.getHeat();
    if (heat <= 0.01) return;

    game.chaseStepTimer -= dt;
    if (game.chaseStepTimer <= 0) {
        Sound.footstep();
        game.chaseStepTimer = THREE.MathUtils.lerp(0.38, 0.2, heat);
    }

    game.barkTimer -= dt;
    if (game.barkTimer <= 0) {
        Sound.bark();
        game.barkTimer = THREE.MathUtils.lerp(3.8, 1.9, heat) + Math.random() * 1.4;
    }
}

/* ---------- Player presentation ---------- */
function updatePlayer(dt) {
    const playing = game.mode === "playing";
    const targetX = playing || game.mode === "over" ? LANES[game.lane] : 0;

    player.root.position.x = damp(player.root.position.x, targetX, 11, dt);
    player.root.position.y = PLAYER_BASE_Y + game.height;

    const sliding = game.slideT > 0;
    const jumping = !game.grounded && !game.onTrain;
    const riding = !!game.onTrain;
    const laneLean = clamp((targetX - player.root.position.x) * 0.16, -0.22, 0.22);

    player.update(dt, {
        mode: game.mode,
        speed: game.speed,
        airborne: jumping,
        sliding,
        riding,
        lean: laneLean,
    });

    // Leave a short colorful trail behind aerial flourishes.
    if (game.mode === "playing" && jumping) {
        game.jumpTrailTimer = (game.jumpTrailTimer || 0) - dt;
        if (game.jumpTrailTimer <= 0) {
            game.jumpTrailTimer = 0.075;
            const style = player.jumpStyle();
            emitBurst(
                player.root.position.x,
                PLAYER_BASE_Y + game.height + 1.0,
                player.root.position.z,
                2,
                TRICK_TRAIL_COLORS[style] || 0x38bdf8
            );
        }
    } else {
        game.jumpTrailTimer = 0;
    }

    const supportY = game.onTrain
        ? roofHeightOf(game.onTrain) - PLAYER_BASE_Y
        : game.grounded ? 0 : 0;
    playerShadow.position.set(
        player.root.position.x,
        PLAYER_BASE_Y + supportY + 0.005,
        player.root.position.z
    );
    const airGap = Math.max(0, game.height - supportY);
    const shadowScale = clamp(1 - airGap * 0.22, 0.52, 1);
    playerShadow.scale.set(shadowScale, shadowScale, 1);
    playerShadow.material.opacity = 0.52 * clamp(1 - airGap * 0.34, 0.2, 1);
}

/* ---------- Camera ---------- */
function updateCamera(dt) {
    const playing = game.mode === "playing";
    let targetX;

    if (game.mode === "menu") {
        targetX = Math.sin(game.elapsed * 0.32) * 1.25;
    } else {
        targetX = player.root.position.x * 0.28;
    }

    const heightLift = game.height * 0.62;
    const targetY = game.mode === "menu" ? 5.75 : 5.4 + heightLift;

    camera.position.x = damp(camera.position.x, targetX, 3.2, dt);
    camera.position.y = damp(camera.position.y, targetY, 3.2, dt);
    camera.position.z = damp(camera.position.z, 13 + game.height * 0.1, 3.2, dt);

    if (game.shake > 0.001) {
        camera.position.x += (Math.random() - 0.5) * game.shake;
        camera.position.y += (Math.random() - 0.5) * game.shake * 0.7;
        game.shake = Math.max(0, game.shake - dt * 2.4);
    }

    camera.lookAt(player.root.position.x * 0.12, 1.4 + heightLift, -16);

    const speedNorm = playing
        ? clamp((game.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1)
        : 0;
    camera.fov = damp(camera.fov, 58 + speedNorm * 4.5, 2, dt);
    camera.updateProjectionMatrix();
}

/* ---------- Input ---------- */
function moveLeft() {
    if (game.mode !== "playing") return;
    const next = Math.max(0, game.lane - 1);
    if (next !== game.lane) {
        game.lane = next;
        player.steer(-1);
        Sound.move();
    }
}

function moveRight() {
    if (game.mode !== "playing") return;
    const next = Math.min(2, game.lane + 1);
    if (next !== game.lane) {
        game.lane = next;
        player.steer(1);
        Sound.move();
    }
}

function jump() {
    if (game.mode !== "playing") return;
    if (game.slideT > 0) return;
    if (!game.grounded && !game.onTrain) return;

    if (game.onTrain) {
        releaseTrain(game.onTrain, 1.05);
        game.onTrain = null;
    }

    game.grounded = false;
    game.vy = JUMP_VELOCITY;
    game.jumpTrailTimer = 0;
    player.startJump();
    Sound.jump();

    const style = player.jumpStyle();
    showTrickCallout(style);
    if (style === "backflip" || style === "frontflip" || style === "corkscrew") {
        game.shake = Math.max(game.shake, 0.075);
    }
    const trailColor = TRICK_TRAIL_COLORS[style] || 0x38bdf8;
    emitBurst(
        player.root.position.x,
        PLAYER_BASE_Y + game.height + 0.22,
        player.root.position.z,
        style === "backflip" || style === "frontflip" || style === "corkscrew" ? 11 : 7,
        trailColor
    );
}

function slide() {
    if (game.mode !== "playing") return;
    if (!game.grounded && !game.onTrain) return;
    if (game.slideT === 0) {
        game.slideT = SLIDE_DURATION;
        Sound.slide();
        emitBurst(player.root.position.x, PLAYER_BASE_Y + game.height + 0.24, player.root.position.z, 6, 0xe2e8f0);
    }
}

document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const handled = [
        "arrowleft", "arrowright", "arrowup", "arrowdown", " ", "a", "d", "w", "s", "p", "escape",
    ];
    if (handled.includes(key)) event.preventDefault();
    if (event.repeat) return;

    if (game.mode === "menu") {
        if (key === " " || key === "enter") startRun();
        return;
    }
    if (game.mode === "over") {
        if (key === " " || key === "enter") startRun();
        return;
    }
    if (key === "p" || key === "escape") {
        togglePause();
        return;
    }
    if (game.mode !== "playing") return;

    if (key === "arrowleft" || key === "a") moveLeft();
    else if (key === "arrowright" || key === "d") moveRight();
    else if (key === "arrowup" || key === "w" || key === " ") jump();
    else if (key === "arrowdown" || key === "s") slide();
});

let swipeStart = null;
stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
}, { passive: true });

stage.addEventListener("pointerup", (event) => {
    if (!swipeStart || event.pointerId !== swipeStart.id) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;

    if (game.mode !== "playing") return;
    if (Math.hypot(dx, dy) < 26) return;

    if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) moveLeft();
        else moveRight();
    } else if (dy < 0) {
        jump();
    } else {
        slide();
    }
}, { passive: true });

stage.addEventListener("pointercancel", () => {
    swipeStart = null;
});

document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        const action = button.dataset.action;
        if (action === "left") moveLeft();
        else if (action === "right") moveRight();
        else if (action === "jump") jump();
        else if (action === "slide") slide();
    }, { passive: false });
});

stage.addEventListener("contextmenu", (event) => event.preventDefault());

/* ---------- Buttons ---------- */
function syncSoundButton() {
    soundIcon.textContent = Sound.muted ? "🔇" : "🔊";
    soundBtn.classList.toggle("is-muted", Sound.muted);
    soundBtn.setAttribute("aria-pressed", String(Sound.muted));
    soundBtn.setAttribute("aria-label", Sound.muted ? "Unmute sound" : "Mute sound");
}

$("startBtn").addEventListener("click", startRun);
$("restartBtn").addEventListener("click", startRun);
$("resumeBtn").addEventListener("click", () => setPaused(false));
$("pauseRestartBtn").addEventListener("click", startRun);
$("menuBtn").addEventListener("click", toMenu);
pauseBtn.addEventListener("click", togglePause);
soundBtn.addEventListener("click", () => {
    Sound.unlock();
    Sound.toggleMuted();
    syncSoundButton();
});
boosterBtn.addEventListener("click", () => {
    game.boosterArmed = !game.boosterArmed;
    Sound.move();
    syncBoosterUi();
});
syncSoundButton();
syncBoosterUi();

document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.mode === "playing") setPaused(true);
});

/* ---------- Resize ---------- */
function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resize).observe(stage);
} else {
    window.addEventListener("resize", resize);
}
window.addEventListener("resize", resize);

/* ---------- Loop ---------- */
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    game.elapsed += dt;

    if (game.mode === "playing") {
        updateGame(dt);
    }

    const envSpeed =
        game.mode === "playing" ? game.speed : game.mode === "menu" ? 5.2 : 0;
    world.update(dt, envSpeed);
    updatePlayer(dt);
    chase.update(dt, {
        mode: game.mode,
        speed: game.speed,
        playerX: player.root.position.x,
        playerZ: player.root.position.z,
        playerHeight: game.height,
        sliding: game.slideT > 0,
        airborne: !game.grounded && !game.onTrain,
        cleanTime: game.mistakeFreeT,
    });
    updateChaseAudio(dt);
    updateParticles(dt);
    updateCamera(dt);
    updateHud();

    renderer.render(scene, camera);
}

resize();
renderMissions();
toMenu();
animate();
