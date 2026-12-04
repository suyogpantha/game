import * as THREE from "three";
import { limbGeometry, roundedBoxGeometry, createMesh } from "./geometry.js";

/* ------------------------------------------------------------------ *
 *  The runner — a fully rigged low-poly human with PBR clothing,
 *  articulated shoulders/elbows/hips/knees and a full run cycle.
 * ------------------------------------------------------------------ */

const damp = (current, target, lambda, dt) =>
    THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));

export function createPlayer() {
    const root = new THREE.Group();

    // The rig hangs from a hip-height pivot so flips and slides can rotate
    // the whole character naturally instead of spinning around its shoes.
    const flip = new THREE.Group();
    flip.position.y = 1.08;
    root.add(flip);

    const body = new THREE.Group();
    body.position.y = -1.08;
    flip.add(body);

    const mats = {
        jacket: new THREE.MeshPhysicalMaterial({
            color: 0xf25c2a,
            roughness: 0.66,
            metalness: 0.05,
            sheen: 0.6,
            sheenColor: new THREE.Color(0xffb38a),
            sheenRoughness: 0.55,
        }),
        jacketDark: new THREE.MeshStandardMaterial({
            color: 0xb93a1c,
            roughness: 0.72,
            metalness: 0.08,
        }),
        pants: new THREE.MeshPhysicalMaterial({
            color: 0x3b5bdb,
            roughness: 0.82,
            metalness: 0.02,
            sheen: 0.3,
            sheenColor: new THREE.Color(0x9bb4ff),
            sheenRoughness: 0.7,
        }),
        skin: new THREE.MeshPhysicalMaterial({
            color: 0xd4a373,
            roughness: 0.55,
            metalness: 0.0,
            clearcoat: 0.12,
            clearcoatRoughness: 0.65,
        }),
        skinDark: new THREE.MeshStandardMaterial({ color: 0xb77952, roughness: 0.6 }),
        hair: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.12 }),
        cap: new THREE.MeshPhysicalMaterial({
            color: 0x7c3aed,
            roughness: 0.44,
            metalness: 0.15,
            clearcoat: 0.45,
            clearcoatRoughness: 0.35,
        }),
        capDark: new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.55 }),
        accent: new THREE.MeshStandardMaterial({
            color: 0xffd23f,
            roughness: 0.4,
            metalness: 0.15,
        }),
        accentWarm: new THREE.MeshStandardMaterial({
            color: 0xff5c8a,
            roughness: 0.42,
            metalness: 0.1,
        }),
        pack: new THREE.MeshPhysicalMaterial({
            color: 0x2fa96b,
            roughness: 0.62,
            metalness: 0.05,
            sheen: 0.4,
            sheenColor: new THREE.Color(0xa7f3d0),
            sheenRoughness: 0.6,
        }),
        packDark: new THREE.MeshStandardMaterial({ color: 0x1d7a4d, roughness: 0.7 }),
        strap: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }),
        metal: new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            metalness: 0.95,
            roughness: 0.22,
            envMapIntensity: 1.4,
        }),
        shoe: new THREE.MeshPhysicalMaterial({
            color: 0xf8fafc,
            roughness: 0.46,
            metalness: 0.05,
            clearcoat: 0.4,
            clearcoatRoughness: 0.4,
        }),
        sole: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.92 }),
        eye: new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.35 }),
        eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    };

    /* ---------- Torso ---------- */
    const torsoGeometry = new THREE.CapsuleGeometry(0.27, 0.27, 8, 22);
    const torso = createMesh(torsoGeometry, mats.jacket, {
        position: [0, 1.39, 0],
        scale: [1.08, 1.0, 0.74],
    });
    body.add(torso);

    const hem = createMesh(new THREE.CylinderGeometry(0.278, 0.3, 0.085, 22), mats.jacketDark, {
        position: [0, 1.075, 0],
        scale: [1.08, 1, 0.78],
    });
    body.add(hem);

    const collar = createMesh(new THREE.TorusGeometry(0.132, 0.036, 8, 24), mats.jacketDark, {
        position: [0, 1.76, 0],
        rotation: [Math.PI / 2, 0, 0],
        scale: [1.05, 1, 1],
    });
    body.add(collar);

    // Zipper and chest badge.
    body.add(createMesh(new THREE.BoxGeometry(0.022, 0.5, 0.018), mats.metal, {
        position: [0, 1.4, -0.198],
        castShadow: false,
    }));
    body.add(createMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), mats.accentWarm, {
        position: [0.14, 1.56, -0.2],
        rotation: [Math.PI / 2, 0, 0],
        castShadow: false,
    }));

    // Belt.
    body.add(createMesh(new THREE.BoxGeometry(0.46, 0.055, 0.32), mats.strap, {
        position: [0, 1.045, 0],
    }));
    body.add(createMesh(new THREE.BoxGeometry(0.09, 0.065, 0.025), mats.metal, {
        position: [0, 1.045, -0.168],
    }));

    /* ---------- Hips ---------- */
    const hips = createMesh(new THREE.CapsuleGeometry(0.235, 0.09, 6, 18), mats.pants, {
        position: [0, 1.0, 0],
        scale: [1.0, 1, 0.82],
    });
    body.add(hips);

    /* ---------- Head ---------- */
    const head = new THREE.Group();
    head.position.set(0, 1.98, 0);
    body.add(head);

    const neck = createMesh(new THREE.CylinderGeometry(0.072, 0.088, 0.14, 14), mats.skin, {
        position: [0, -0.1, 0],
    });
    head.add(neck);

    const skull = createMesh(new THREE.SphereGeometry(0.23, 28, 22), mats.skin, {
        position: [0, 0.01, 0],
        scale: [0.97, 1.08, 0.98],
    });
    head.add(skull);

    // Ears.
    for (const side of [-1, 1]) {
        head.add(createMesh(new THREE.SphereGeometry(0.045, 10, 10), mats.skin, {
            position: [side * 0.222, 0.0, 0.0],
            scale: [0.55, 1.05, 0.8],
        }));
    }

    // Face features.
    for (const side of [-1, 1]) {
        head.add(createMesh(new THREE.SphereGeometry(0.034, 12, 10), mats.eyeWhite, {
            position: [side * 0.077, 0.04, -0.205],
            scale: [1, 1.05, 0.55],
            castShadow: false,
        }));
        head.add(createMesh(new THREE.SphereGeometry(0.018, 10, 8), mats.eye, {
            position: [side * 0.077, 0.04, -0.226],
            castShadow: false,
        }));
        head.add(createMesh(new THREE.BoxGeometry(0.062, 0.011, 0.012), mats.hair, {
            position: [side * 0.077, 0.089, -0.222],
            rotation: [0, 0, side * -0.08],
            castShadow: false,
        }));
    }
    head.add(createMesh(new THREE.SphereGeometry(0.034, 10, 8), mats.skin, {
        position: [0, 0.0, -0.225],
        scale: [0.82, 1.0, 1.15],
    }));
    head.add(createMesh(new THREE.BoxGeometry(0.065, 0.011, 0.012), mats.skinDark, {
        position: [0, -0.082, -0.216],
        castShadow: false,
    }));

    // Hair mass at the back and sides.
    head.add(createMesh(new THREE.SphereGeometry(0.24, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), mats.hair, {
        position: [0, 0.015, 0.006],
        scale: [1.0, 1.03, 1.0],
    }));
    head.add(createMesh(roundedBoxGeometry(0.31, 0.3, 0.14, 0.06, 0.01), mats.hair, {
        position: [0, 0.025, 0.13],
    }));
    for (const side of [-1, 1]) {
        head.add(createMesh(roundedBoxGeometry(0.075, 0.17, 0.11, 0.025, 0.008), mats.hair, {
            position: [side * 0.197, -0.02, 0.03],
        }));
    }

    // Backwards cap.
    head.add(createMesh(new THREE.SphereGeometry(0.252, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2), mats.cap, {
        position: [0, 0.11, 0],
        scale: [1.03, 0.88, 1.03],
    }));
    head.add(createMesh(roundedBoxGeometry(0.44, 0.032, 0.27, 0.06, 0.01), mats.capDark, {
        position: [0, 0.105, 0.235],
        rotation: [-0.1, 0, 0],
    }));
    head.add(createMesh(new THREE.SphereGeometry(0.032, 12, 10), mats.capDark, {
        position: [0, 0.335, 0],
    }));
    head.add(createMesh(new THREE.CircleGeometry(0.052, 20), mats.accent, {
        position: [0, 0.19, 0.252],
        castShadow: false,
    }));

    // Over-ear headphones over the cap.
    head.add(createMesh(new THREE.TorusGeometry(0.275, 0.021, 8, 28, Math.PI), mats.capDark, {
        position: [0, 0.02, 0.018],
        rotation: [0, 0, 0],
    }));
    for (const side of [-1, 1]) {
        head.add(createMesh(new THREE.CylinderGeometry(0.083, 0.083, 0.055, 18), mats.capDark, {
            position: [side * 0.245, 0.0, 0.018],
            rotation: [0, 0, Math.PI / 2],
        }));
        head.add(createMesh(new THREE.TorusGeometry(0.062, 0.012, 6, 20), mats.accent, {
            position: [side * 0.274, 0.0, 0.018],
            rotation: [0, Math.PI / 2, 0],
            castShadow: false,
        }));
    }

    /* ---------- Backpack ---------- */
    const pack = new THREE.Group();
    pack.position.set(0, 1.42, 0.29);
    body.add(pack);
    pack.add(createMesh(roundedBoxGeometry(0.43, 0.54, 0.24, 0.08, 0.02), mats.pack, {
        position: [0, 0, 0],
    }));
    pack.add(createMesh(roundedBoxGeometry(0.39, 0.15, 0.255, 0.05, 0.012), mats.packDark, {
        position: [0, 0.2, 0.005],
        rotation: [0.08, 0, 0],
    }));
    pack.add(createMesh(new THREE.BoxGeometry(0.26, 0.022, 0.03), mats.strap, {
        position: [0, 0.06, 0.126],
        castShadow: false,
    }));
    pack.add(createMesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), mats.metal, {
        position: [0, 0.03, 0.133],
        castShadow: false,
    }));
    pack.add(createMesh(new THREE.CircleGeometry(0.062, 20), mats.accent, {
        position: [0, -0.1, 0.125],
        castShadow: false,
    }));
    for (const side of [-1, 1]) {
        pack.add(createMesh(roundedBoxGeometry(0.1, 0.26, 0.12, 0.035, 0.01), mats.packDark, {
            position: [side * 0.235, -0.07, 0.0],
        }));
    }

    // Shoulder straps.
    for (const side of [-1, 1]) {
        body.add(createMesh(roundedBoxGeometry(0.062, 0.55, 0.035, 0.018, 0.006), mats.strap, {
            position: [side * 0.17, 1.42, -0.2],
            rotation: [0.08, 0, side * 0.06],
        }));
    }

    /* ---------- Arms ---------- */
    const arms = {};
    for (const side of [-1, 1]) {
        const key = side < 0 ? "L" : "R";
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.345, 1.66, 0);
        body.add(shoulder);

        const shoulderCap = createMesh(new THREE.SphereGeometry(0.112, 16, 14), mats.jacket, {
            position: [0, -0.02, 0],
            scale: [1, 0.95, 1],
        });
        shoulder.add(shoulderCap);

        const upper = createMesh(limbGeometry(0.088, 0.24), mats.jacket, {
            position: [0, -0.02, 0],
            scale: [1, 1, 0.92],
        });
        shoulder.add(upper);

        const armBand = createMesh(new THREE.TorusGeometry(0.093, 0.011, 6, 18), mats.accent, {
            position: [0, -0.18, 0],
            rotation: [Math.PI / 2, 0, 0],
            castShadow: false,
        });
        shoulder.add(armBand);

        const elbow = new THREE.Group();
        elbow.position.set(0, -0.42, 0);
        shoulder.add(elbow);

        const forearm = createMesh(limbGeometry(0.073, 0.22), mats.jacket, {
            position: [0, 0, 0],
            scale: [1, 1, 0.9],
        });
        elbow.add(forearm);

        const cuff = createMesh(new THREE.CylinderGeometry(0.078, 0.07, 0.06, 14), mats.jacketDark, {
            position: [0, -0.31, 0],
        });
        elbow.add(cuff);

        const hand = createMesh(new THREE.SphereGeometry(0.076, 14, 12), mats.skin, {
            position: [0, -0.37, 0],
            scale: [0.9, 1.1, 0.75],
        });
        elbow.add(hand);

        if (key === "R") {
            const watch = createMesh(new THREE.TorusGeometry(0.078, 0.015, 6, 18), mats.metal, {
                position: [0, -0.255, 0],
                rotation: [Math.PI / 2, 0, 0],
                castShadow: false,
            });
            elbow.add(watch);
            const watchFace = createMesh(new THREE.BoxGeometry(0.055, 0.012, 0.045), mats.accent, {
                position: [0, -0.255, 0.068],
                castShadow: false,
            });
            elbow.add(watchFace);
        }

        arms[key] = { shoulder, elbow };
    }

    /* ---------- Legs ---------- */
    const legs = {};
    for (const side of [-1, 1]) {
        const key = side < 0 ? "L" : "R";
        const hip = new THREE.Group();
        hip.position.set(side * 0.155, 1.0, 0);
        body.add(hip);

        const thigh = createMesh(limbGeometry(0.108, 0.27), mats.pants, {
            position: [0, 0, 0],
            scale: [1, 1, 0.95],
        });
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.set(0, -0.46, 0);
        hip.add(knee);

        const shin = createMesh(limbGeometry(0.086, 0.27), mats.pants, {
            position: [0, 0, 0],
            scale: [1, 1, 0.9],
        });
        knee.add(shin);

        const foot = new THREE.Group();
        foot.position.set(0, -0.44, 0);
        knee.add(foot);

        const shoeUpper = createMesh(roundedBoxGeometry(0.175, 0.15, 0.35, 0.055, 0.015), mats.shoe, {
            position: [0, -0.015, -0.065],
            scale: [1, 1, 1],
        });
        foot.add(shoeUpper);

        const toe = createMesh(roundedBoxGeometry(0.16, 0.11, 0.15, 0.04, 0.012), mats.shoe, {
            position: [0, -0.02, -0.2],
        });
        foot.add(toe);

        const sole = createMesh(roundedBoxGeometry(0.185, 0.065, 0.38, 0.03, 0.008), mats.sole, {
            position: [0, -0.11, -0.065],
        });
        foot.add(sole);

        const soleGlow = createMesh(new THREE.BoxGeometry(0.19, 0.016, 0.36), mats.accent, {
            position: [0, -0.083, -0.065],
            castShadow: false,
        });
        foot.add(soleGlow);

        // Laces.
        for (let i = 0; i < 3; i++) {
            foot.add(createMesh(new THREE.BoxGeometry(0.1, 0.008, 0.016), mats.capDark, {
                position: [0, 0.062 - i * 0.018, -0.075 - i * 0.04],
                castShadow: false,
            }));
        }

        legs[key] = { hip, knee, foot };
    }

    /* ---------- Shadow / glow helpers ---------- */
    const playerGlow = new THREE.PointLight(0xffd9a0, 3, 6, 2);
    playerGlow.position.set(0, 1.3, -0.1);
    root.add(playerGlow);

    const BODY_BASE_Y = -1.08;
    const TWO_PI = Math.PI * 2;
    const AIR_TIME = 0.82;
    const JUMP_STYLES = ["backflip", "frontflip", "star", "kick", "pike", "corkscrew"];

    let phase = Math.random() * Math.PI * 2;
    let jumpIndex = -1;
    let jumpName = "backflip";
    let jumpTimer = 0;
    let jumping = false;
    let landingTimer = 0;
    let coinTimer = 0;
    let powerTimer = 0;
    let steerTimer = 0;
    let steerDir = 0;
    let rideBlend = 0;

    function startJump() {
        let next = Math.floor(Math.random() * JUMP_STYLES.length);
        if (next === jumpIndex) {
            next = (next + 1 + Math.floor(Math.random() * (JUMP_STYLES.length - 1))) % JUMP_STYLES.length;
        }
        jumpIndex = next;
        jumpName = JUMP_STYLES[jumpIndex];
        jumpTimer = 0;
        jumping = true;
        landingTimer = 0;
        flip.rotation.set(0, 0, 0);
    }

    function land() {
        if (jumping) landingTimer = 0.22;
        jumping = false;
        jumpTimer = 0;
        flip.rotation.set(0, 0, 0);
    }

    function coinFlair() {
        coinTimer = 0.36;
    }

    function powerFlair() {
        powerTimer = 0.62;
        coinTimer = Math.max(coinTimer, 0.14);
    }

    function steer(direction) {
        steerDir = Math.sign(direction) || 0;
        steerTimer = 0.22;
    }

    function update(dt, ctx) {
        const mode = ctx.mode;
        const playing = mode === "playing";
        const airborne = !!ctx.airborne;
        const sliding = !!ctx.sliding;
        const riding = !!ctx.riding;
        const laneLean = THREE.MathUtils.clamp(ctx.lean || 0, -0.3, 0.3);
        const speedNorm = THREE.MathUtils.clamp((ctx.speed - 12) / 26, 0, 1);

        if (playing) phase += dt * (7.8 + speedNorm * 8.4);
        else phase += dt * 2.1;

        landingTimer = Math.max(0, landingTimer - dt);
        coinTimer = Math.max(0, coinTimer - dt);
        powerTimer = Math.max(0, powerTimer - dt);
        steerTimer = Math.max(0, steerTimer - dt);
        rideBlend = damp(rideBlend, riding && playing ? 1 : 0, 8, dt);

        if (airborne && !jumping) startJump();
        if (!airborne && jumping) land();
        if (jumping) jumpTimer += dt;

        const swing = Math.sin(phase);
        let hipL = swing * 0.96;
        let hipR = -swing * 0.96;
        let kneeL = 0.12 + Math.max(0, -Math.sin(phase + 0.4)) * 1.2;
        let kneeR = 0.12 + Math.max(0, -Math.sin(phase + Math.PI + 0.4)) * 1.2;
        let shL = -swing * 0.86;
        let shR = swing * 0.86;
        let elL = 0.55 + Math.max(0, Math.sin(phase)) * 0.55;
        let elR = 0.55 + Math.max(0, -Math.sin(phase)) * 0.55;
        let armLZ = -0.06;
        let armRZ = 0.06;
        let legLZ = 0;
        let legRZ = 0;
        let bob = Math.abs(Math.sin(phase)) * 0.05;
        let bodyLean = -0.12 - speedNorm * 0.08;
        let bodyRoll = -laneLean * 1.3;
        let twist = swing * 0.06;
        let headX = 0.05;
        let headY = -twist * 0.7;
        let flipX = 0;
        let flipY = 0;
        let flipZ = 0;
        let directFlip = false;

        if (airborne) {
            const progress = THREE.MathUtils.clamp(jumpTimer / AIR_TIME, 0, 1);
            const eased = progress * progress * (3 - 2 * progress);
            bob = 0.015;

            if (jumpName === "backflip" || jumpName === "frontflip") {
                directFlip = true;
                flipX = (jumpName === "backflip" ? -1 : 1) * TWO_PI * eased;
                hipL = -1.62;
                hipR = -1.48;
                kneeL = 2.2;
                kneeR = 2.05;
                shL = -0.9;
                shR = -1.02;
                elL = 1.95;
                elR = 1.8;
                bodyLean = jumpName === "backflip" ? -0.18 : 0.12;
                bodyRoll = -laneLean * 0.25;
                twist = 0;
                headX = -0.3;
            } else if (jumpName === "star") {
                hipL = 0.2;
                hipR = -0.18;
                kneeL = 0.35;
                kneeR = 0.4;
                legLZ = -0.78;
                legRZ = 0.78;
                shL = -0.58;
                shR = 0.58;
                elL = 0.24;
                elR = 0.24;
                armLZ = -1.52;
                armRZ = 1.52;
                bodyLean = -0.03;
                bodyRoll = laneLean * 0.35;
                twist = Math.sin(progress * Math.PI) * 0.22;
                headX = -0.08;
            } else if (jumpName === "kick") {
                hipL = -0.58;
                hipR = 1.52;
                kneeL = 1.2;
                kneeR = 0.08;
                legRZ = 0.12;
                shL = -0.95;
                shR = 0.6;
                elL = 1.55;
                elR = 1.25;
                armLZ = -0.72;
                armRZ = 0.55;
                bodyLean = -0.32;
                bodyRoll = 0.18 - laneLean * 0.4;
                twist = -0.12;
                headX = -0.2;
            } else if (jumpName === "pike") {
                hipL = 1.4;
                hipR = 1.34;
                kneeL = 0.12;
                kneeR = 0.12;
                shL = 1.3;
                shR = 1.3;
                elL = 0.2;
                elR = 0.2;
                armLZ = -0.24;
                armRZ = 0.24;
                bodyLean = -0.28;
                bodyRoll = -laneLean * 0.45;
                twist = 0;
                headX = -0.35;
            } else {
                // Corkscrew: a full sideways barrel roll with a little twist.
                directFlip = true;
                flipZ = -TWO_PI * eased;
                flipY = Math.sin(progress * Math.PI) * 0.55;
                hipL = -1.15;
                hipR = -1.4;
                kneeL = 1.65;
                kneeR = 1.45;
                shL = -0.55;
                shR = -1.15;
                elL = 1.5;
                elR = 1.7;
                bodyLean = -0.06;
                bodyRoll = -laneLean * 0.2;
                twist = 0;
                headX = -0.22;
            }
        } else if (sliding) {
            hipL = 0.25;
            hipR = -0.32;
            kneeL = 0.18;
            kneeR = 0.9;
            shL = 0.9;
            shR = -0.72;
            elL = 0.42;
            elR = 1.2;
            armLZ = -0.7;
            armRZ = 0.9;
            legLZ = -0.14;
            legRZ = 0.16;
            bob = 0;
            bodyLean = -0.18;
            bodyRoll = -0.14 - laneLean * 0.5;
            twist = -0.08;
            headX = 0.14;
            flipX = 0.68;
        } else if (riding && rideBlend > 0.04) {
            const balance = Math.sin(phase * 0.9) * 0.12 * rideBlend;
            hipL = 0.18;
            hipR = -0.18;
            kneeL = 0.32;
            kneeR = 0.32;
            shL = -0.28;
            shR = 0.28;
            elL = 0.22;
            elR = 0.22;
            armLZ = -1.15;
            armRZ = 1.15;
            legLZ = -0.28;
            legRZ = 0.28;
            bob = Math.abs(Math.sin(phase * 0.8)) * 0.03 * rideBlend;
            bodyLean = -0.04;
            bodyRoll = -laneLean * 0.7 + balance;
            twist = balance * 0.5;
            headX = 0.03;
        } else if (mode === "over") {
            hipL = 0.42;
            hipR = -0.28;
            kneeL = 0.55;
            kneeR = 0.32;
            shL = -2.15;
            shR = -2.35;
            elL = 0.36;
            elR = 0.28;
            armLZ = -0.5;
            armRZ = 0.5;
            legLZ = -0.18;
            legRZ = 0.22;
            bob = -0.02;
            bodyLean = 0.2;
            bodyRoll = 0.16;
            twist = -0.18;
            headX = 0.18;
            headY = 0.25;
        } else if (playing) {
            // The run cycle already reads as a sprint, with a little extra
            // shoulder roll and head bob added below for personality.
            headX = 0.04 + Math.sin(phase * 2) * 0.015;
            headY = -twist * 0.7 + Math.sin(phase) * 0.05;
        } else {
            const breathe = Math.sin(phase * 0.8);
            hipL = 0.05;
            hipR = -0.035;
            kneeL = 0.1;
            kneeR = 0.08;
            shL = -0.08 + breathe * 0.02;
            shR = 0.07 - breathe * 0.02;
            elL = 0.2;
            elR = 0.24;
            bob = breathe * 0.012;
            bodyLean = -0.025;
            bodyRoll = 0;
            twist = Math.sin(phase * 0.45) * 0.03;
            headX = 0.015;
            headY = Math.sin(phase * 0.35) * 0.08;
        }

        // Lane change: lean hard into the cut and throw the outside arm out.
        if (steerTimer > 0) {
            const pulse = Math.sin((1 - steerTimer / 0.22) * Math.PI);
            bodyRoll -= steerDir * 0.42 * pulse;
            twist += steerDir * 0.16 * pulse;
            shR -= steerDir > 0 ? 0.55 * pulse : 0;
            shL += steerDir < 0 ? 0.55 * pulse : 0;
            armRZ += steerDir > 0 ? 0.45 * pulse : 0;
            armLZ -= steerDir < 0 ? 0.45 * pulse : 0;
            headY -= steerDir * 0.34 * pulse;
        }

        // Coin pickup: a quick fist pump without interrupting the run.
        if (coinTimer > 0) {
            const pulse = Math.sin((1 - coinTimer / 0.36) * Math.PI);
            shR -= 1.15 * pulse;
            elR += 0.55 * pulse;
            armRZ += 0.58 * pulse;
            twist -= 0.08 * pulse;
            headY -= 0.16 * pulse;
        }

        // Power-up: arms thrown wide, chest open, bright surge.
        if (powerTimer > 0) {
            const pulse = Math.sin((1 - powerTimer / 0.62) * Math.PI);
            shL -= 0.45 * pulse;
            shR -= 0.45 * pulse;
            armLZ -= 1.1 * pulse;
            armRZ += 1.1 * pulse;
            elL -= 0.3 * pulse;
            elR -= 0.3 * pulse;
            bodyLean -= 0.18 * pulse;
            bodyRoll += Math.sin(phase * 2.4) * 0.06 * pulse;
            headX -= 0.12 * pulse;
        }

        // Landings absorb into the knees and finish with a small settle.
        if (landingTimer > 0) {
            const pulse = Math.sin((1 - landingTimer / 0.22) * Math.PI);
            hipL -= 0.18 * pulse;
            hipR -= 0.18 * pulse;
            kneeL += 0.8 * pulse;
            kneeR += 0.8 * pulse;
            shL += 0.3 * pulse;
            shR -= 0.3 * pulse;
            armLZ -= 0.28 * pulse;
            armRZ += 0.28 * pulse;
            bodyLean -= 0.16 * pulse;
            bob -= 0.025 * pulse;
        }

        const rate = playing ? (airborne ? 19 : 15) : 7;
        legs.L.hip.rotation.x = damp(legs.L.hip.rotation.x, hipL, rate, dt);
        legs.R.hip.rotation.x = damp(legs.R.hip.rotation.x, hipR, rate, dt);
        legs.L.hip.rotation.z = damp(legs.L.hip.rotation.z, legLZ, rate, dt);
        legs.R.hip.rotation.z = damp(legs.R.hip.rotation.z, legRZ, rate, dt);
        legs.L.knee.rotation.x = damp(legs.L.knee.rotation.x, kneeL, rate, dt);
        legs.R.knee.rotation.x = damp(legs.R.knee.rotation.x, kneeR, rate, dt);
        legs.L.foot.rotation.x = damp(
            legs.L.foot.rotation.x,
            sliding ? -0.52 : -(hipL * 0.45) - 0.06,
            12,
            dt
        );
        legs.R.foot.rotation.x = damp(
            legs.R.foot.rotation.x,
            sliding ? -0.34 : -(hipR * 0.45) - 0.06,
            12,
            dt
        );

        arms.L.shoulder.rotation.x = damp(arms.L.shoulder.rotation.x, shL, rate, dt);
        arms.R.shoulder.rotation.x = damp(arms.R.shoulder.rotation.x, shR, rate, dt);
        arms.L.elbow.rotation.x = damp(arms.L.elbow.rotation.x, elL, rate, dt);
        arms.R.elbow.rotation.x = damp(arms.R.elbow.rotation.x, elR, rate, dt);
        arms.L.shoulder.rotation.z = damp(arms.L.shoulder.rotation.z, armLZ, 11, dt);
        arms.R.shoulder.rotation.z = damp(arms.R.shoulder.rotation.z, armRZ, 11, dt);

        body.position.y = damp(body.position.y, BODY_BASE_Y + bob, 12, dt);
        body.rotation.x = damp(body.rotation.x, bodyLean, 9, dt);
        body.rotation.y = damp(body.rotation.y, twist, 9, dt);
        body.rotation.z = damp(body.rotation.z, bodyRoll, 11, dt);
        head.rotation.x = damp(head.rotation.x, headX, 7, dt);
        head.rotation.y = damp(head.rotation.y, headY, 5, dt);
        head.rotation.z = damp(head.rotation.z, -bodyRoll * 0.45, 8, dt);

        if (directFlip) {
            flip.rotation.x = flipX;
            flip.rotation.y = flipY;
            flip.rotation.z = flipZ;
        } else {
            const flipRate = jumping ? 16 : sliding ? 11 : 8;
            flip.rotation.x = damp(flip.rotation.x, flipX, flipRate, dt);
            flip.rotation.y = damp(flip.rotation.y, flipY, flipRate, dt);
            flip.rotation.z = damp(flip.rotation.z, flipZ, flipRate, dt);
        }
        flip.position.y = damp(
            flip.position.y,
            1.08 + (sliding ? -0.2 : 0) + rideBlend * 0.03,
            12,
            dt
        );

        const glowTarget = playing
            ? 3 + (airborne ? 1.2 : 0) + (powerTimer > 0 ? 3 : 0)
            : 1.6;
        playerGlow.intensity = damp(playerGlow.intensity, glowTarget, 5, dt);
        playerGlow.color.setHex(powerTimer > 0 ? 0xffb703 : 0xffd9a0);
    }

    function resetPose() {
        body.position.y = BODY_BASE_Y;
        body.rotation.set(0, 0, 0);
        flip.position.y = 1.08;
        flip.rotation.set(0, 0, 0);
        for (const key of ["L", "R"]) {
            legs[key].hip.rotation.set(0, 0, 0);
            legs[key].knee.rotation.set(0, 0, 0);
            legs[key].foot.rotation.set(0, 0, 0);
            arms[key].shoulder.rotation.set(0, 0, 0);
            arms[key].elbow.rotation.set(0, 0, 0);
        }
        head.rotation.set(0, 0, 0);
        jumpIndex = -1;
        jumpName = "backflip";
        jumpTimer = 0;
        jumping = false;
        landingTimer = 0;
        coinTimer = 0;
        powerTimer = 0;
        steerTimer = 0;
        steerDir = 0;
        rideBlend = 0;
        playerGlow.intensity = 1.6;
        playerGlow.color.setHex(0xffd9a0);
    }

    return {
        root,
        body,
        flip,
        update,
        resetPose,
        startJump,
        land,
        coinFlair,
        powerFlair,
        steer,
        jumpStyle: () => jumpName,
        height: 2.34,
    };
}
