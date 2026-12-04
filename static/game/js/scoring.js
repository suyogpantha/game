/* ------------------------------------------------------------------ *
 *  Score system
 *  Pure helpers + a small state machine used by the game loop.
 *  Everything here is independent of rendering or DOM code.
 * ------------------------------------------------------------------ */

export const MAX_PERMANENT_MULTIPLIER = 30;
export const DOUBLE_DURATION = 10;
export const BOOSTER_MULTIPLIER = 1.5;
export const COIN_POINTS = 25;
const STORAGE_KEY = "subway-dash-score-v1";

/* ---------- Reusable math / formatting helpers ---------- */

export function clampMultiplier(value) {
    return Math.min(MAX_PERMANENT_MULTIPLIER, Math.max(1, Math.round(value)));
}

export function calculateScore(distanceMeters, multiplier, boosterMultiplier = 1) {
    return Math.max(0, Math.floor(distanceMeters * multiplier * boosterMultiplier));
}

export function formatMultiplier(value) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatNumber(value) {
    return Math.max(0, Math.floor(value)).toLocaleString("en-US");
}

const MISSION_TYPES = ["distance", "coins", "distance", "rides", "score"];
const missionTiers = { distance: 0, coins: 0, rides: 0, score: 0 };

function missionTitle(type, target) {
    if (type === "distance") return `Run ${formatNumber(target)} m in one run`;
    if (type === "coins") return `Collect ${target} coins in one run`;
    if (type === "rides") return `Ride ${target} train${target === 1 ? "" : "s"}`;
    return `Score ${formatNumber(target)} points`;
}

/* 29 missions, each worth one permanent multiplier.
 * 1 + 29 = the ×30 permanent cap. */
export const MISSIONS = Array.from({ length: 29 }, (_, index) => {
    const type = MISSION_TYPES[index % MISSION_TYPES.length];
    missionTiers[type] += 1;
    const tier = missionTiers[type];

    let target;
    if (type === "distance") {
        target = Math.round(500 * tier * (1 + 0.7 * (tier - 1)));
    } else if (type === "coins") {
        target = 20 * tier + 10 * tier * (tier - 1);
    } else if (type === "rides") {
        target = 2 * tier + 2 * tier * (tier - 1);
    } else {
        target = Math.round(5000 * tier * (1 + 0.55 * (tier - 1)));
    }

    return {
        id: `mission-${index + 1}`,
        index,
        type,
        target,
        reward: 1,
        title: missionTitle(type, target),
        unit: type === "distance" ? "m" : type === "coins" ? "coins" : type === "rides" ? "rides" : "pts",
    };
});

/* ---------- Persistent score state ---------- */

function defaultState() {
    return {
        highScore: 0,
        completed: [],
        records: { distance: 0, coins: 0, rides: 0, score: 0 },
    };
}

function loadState(storageKey) {
    try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return defaultState();
        const parsed = JSON.parse(raw);
        const base = defaultState();
        return {
            highScore: Math.max(0, Number(parsed.highScore) || 0),
            completed: Array.isArray(parsed.completed) ? parsed.completed : base.completed,
            records: {
                distance: Math.max(0, Number(parsed.records?.distance) || 0),
                coins: Math.max(0, Number(parsed.records?.coins) || 0),
                rides: Math.max(0, Number(parsed.records?.rides) || 0),
                score: Math.max(0, Number(parsed.records?.score) || 0),
            },
        };
    } catch {
        return defaultState();
    }
}

export class ScoreSystem {
    constructor(storageKey = STORAGE_KEY) {
        this.storageKey = storageKey;
        this.state = loadState(storageKey);
        this.active = false;
        this.distance = 0;
        this.runCoins = 0;
        this.runRides = 0;
        this.score = 0;
        this.displayScore = 0;
        this.doubleTimer = 0;
        this.boosterMultiplier = 1;
        this.previousBest = this.state.highScore;
    }

    get highScore() {
        return this.state.highScore;
    }

    get permanentMultiplier() {
        return clampMultiplier(1 + this.state.completed.length);
    }

    get doubleActive() {
        return this.doubleTimer > 0;
    }

    get activeMultiplier() {
        return this.permanentMultiplier * (this.doubleActive ? 2 : 1);
    }

    get totalMultiplier() {
        return this.activeMultiplier * this.boosterMultiplier;
    }

    /* Keep a server/session high score in sync with the local record. */
    seedHighScore(value) {
        const next = Math.max(0, Number(value) || 0);
        if (next > this.state.highScore) {
            this.state.highScore = next;
            this.save();
        }
    }

    startRun({ booster = false } = {}) {
        this.active = true;
        this.distance = 0;
        this.runCoins = 0;
        this.runRides = 0;
        this.score = 0;
        this.displayScore = 0;
        this.doubleTimer = 0;
        this.boosterMultiplier = booster ? BOOSTER_MULTIPLIER : 1;
        this.previousBest = this.state.highScore;
    }

    /* Scores are accumulated from distance so a temporary ×2 boost never
     * reduces an already-earned score when its timer runs out. */
    addDistance(deltaMeters) {
        if (!this.active) return;
        const delta = Math.max(0, deltaMeters);
        this.distance += delta;
        this.score += delta * this.totalMultiplier;
    }

    collectCoin() {
        if (!this.active) return;
        this.runCoins += 1;
        this.score += COIN_POINTS * this.totalMultiplier;
    }

    recordTrainRide() {
        if (!this.active) return;
        this.runRides += 1;
    }

    activateDouble(duration = DOUBLE_DURATION) {
        this.doubleTimer = Math.max(this.doubleTimer, duration);
    }

    /* Called once per rendered frame while a run is live. */
    update(dt) {
        if (!this.active) return;

        if (this.doubleTimer > 0) {
            this.doubleTimer = Math.max(0, this.doubleTimer - dt);
        }

        const target = this.score;
        if (this.displayScore < target) {
            this.displayScore += (target - this.displayScore) * (1 - Math.exp(-7.5 * dt));
            if (target - this.displayScore < 1) this.displayScore = target;
        } else {
            this.displayScore = target;
        }
    }

    evaluateMissions() {
        const snapshot = {
            distance: Math.max(this.state.records.distance, this.distance),
            coins: Math.max(this.state.records.coins, this.runCoins),
            rides: Math.max(this.state.records.rides, this.runRides),
            score: Math.max(this.state.records.score, this.score),
        };

        const completed = [];
        for (const mission of MISSIONS) {
            if (
                !this.state.completed.includes(mission.id) &&
                snapshot[mission.type] >= mission.target
            ) {
                this.state.completed.push(mission.id);
                completed.push(mission);
            }
        }

        if (completed.length > 0) this.save();
        return completed;
    }

    getMissionProgress(limit = 3) {
        const snapshot = {
            distance: Math.max(this.state.records.distance, this.distance),
            coins: Math.max(this.state.records.coins, this.runCoins),
            rides: Math.max(this.state.records.rides, this.runRides),
            score: Math.max(this.state.records.score, this.score),
        };

        return MISSIONS.filter((mission) => !this.state.completed.includes(mission.id))
            .slice(0, limit)
            .map((mission) => {
                const current = Math.min(mission.target, Math.floor(snapshot[mission.type]));
                return {
                    ...mission,
                    current,
                    progress: Math.min(1, current / mission.target),
                    complete: false,
                };
            });
    }

    endRun() {
        const finalScore = Math.floor(this.score);
        const previousHighScore = Math.max(this.previousBest, this.state.highScore);
        const isNewBest = finalScore > previousHighScore;
        const usedPermanent = this.permanentMultiplier;
        const usedActive = this.activeMultiplier;
        const usedTotal = this.totalMultiplier;

        this.evaluateMissions();

        this.state.records.distance = Math.max(this.state.records.distance, Math.floor(this.distance));
        this.state.records.coins = Math.max(this.state.records.coins, this.runCoins);
        this.state.records.rides = Math.max(this.state.records.rides, this.runRides);
        this.state.records.score = Math.max(this.state.records.score, finalScore);
        this.state.highScore = Math.max(this.state.highScore, finalScore);
        this.active = false;
        this.save();

        return {
            score: finalScore,
            distance: Math.floor(this.distance),
            coins: this.runCoins,
            rides: this.runRides,
            permanentMultiplier: usedPermanent,
            activeMultiplier: usedActive,
            totalMultiplier: usedTotal,
            boosterMultiplier: this.boosterMultiplier,
            previousHighScore,
            highScore: this.state.highScore,
            isNewBest,
        };
    }

    save() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.state));
        } catch {
            /* Private browsing / storage disabled. */
        }
    }
}
