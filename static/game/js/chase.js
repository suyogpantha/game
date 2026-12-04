import * as THREE from "three";
import { roundedBoxGeometry, limbGeometry, createMesh } from "./geometry.js";
import { canvasTexture } from "./textures.js";

/* ------------------------------------------------------------------ *
 *  The chase — a police officer and a K-9 unit sprinting behind the
 *  runner. Both are fully procedural and animated.
 * ------------------------------------------------------------------ */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const damp = (current, target, lambda, dt) =>
    THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));

function policePatchTexture() {
    return canvasTexture(256, 128, (ctx, w, h) => {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, "#1b2c4f");
        bg.addColorStop(1, "#101a31");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(220, 235, 255, 0.4)";
        ctx.lineWidth = 5;
        ctx.strokeRect(6, 6, w - 12, h - 12);

        ctx.save();
        ctx.shadowColor = "#d9f6ff";
        ctx.shadowBlur = 8;
        ctx.fillStyle = "#eaf6ff";
        ctx.font = "700 46px 'Arial Black', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("POLICE", w / 2, h * 0.45);
        ctx.restore();

        ctx.fillStyle = "#38bdf8";
        ctx.font = "600 20px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("K-9 UNIT · 07", w / 2, h * 0.76);
    });
}

export function createChase() {
    const group = new THREE.Group();
    group.visible = false;

    const mats = {
        navy: new THREE.MeshPhysicalMaterial({
            color: 0x1d4ed8,
            roughness: 0.62,
            metalness: 0.05,
            sheen: 0.5,
            sheenColor: new THREE.Color(0x93c5fd),
            sheenRoughness: 0.7,
        }),
        navyDark: new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.72 }),
        vest: new THREE.MeshPhysicalMaterial({
            color: 0xfacc15,
            roughness: 0.52,
            metalness: 0.08,
            emissive: 0x854d0e,
            emissiveIntensity: 0.45,
            clearcoat: 0.25,
            clearcoatRoughness: 0.5,
        }),
        reflective: new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.4,
            roughness: 0.28,
            emissive: 0x94a3b8,
            emissiveIntensity: 0.45,
        }),
        skin: new THREE.MeshPhysicalMaterial({
            color: 0xc2410c,
            roughness: 0.55,
            clearcoat: 0.1,
            clearcoatRoughness: 0.7,
        }),
        hair: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 }),
        boot: new THREE.MeshPhysicalMaterial({
            color: 0x111827,
            roughness: 0.42,
            metalness: 0.12,
            clearcoat: 0.35,
            clearcoatRoughness: 0.4,
        }),
        gold: new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            metalness: 1,
            roughness: 0.24,
            envMapIntensity: 1.5,
        }),
        steel: new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            metalness: 1,
            roughness: 0.22,
            envMapIntensity: 1.5,
        }),
        flashlight: new THREE.MeshStandardMaterial({
            color: 0xfef9c3,
            emissive: 0xfde047,
            emissiveIntensity: 4,
            roughness: 0.3,
        }),
        fur: new THREE.MeshPhysicalMaterial({
            color: 0x92400e,
            roughness: 0.78,
            metalness: 0.02,
            sheen: 0.4,
            sheenColor: new THREE.Color(0xfbbf24),
            sheenRoughness: 0.8,
        }),
        furDark: new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 }),
        furLight: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.76 }),
        nose: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35 }),
        tongue: new THREE.MeshStandardMaterial({ color: 0xf87171, roughness: 0.55 }),
        collar: new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0x991b1b,
            emissiveIntensity: 0.7,
            roughness: 0.45,
        }),
    };

    /* ============================================================== *
     *  Police officer
     * ============================================================== */
    const police = new THREE.Group();
    police.position.set(-4.15, 0.1, 5.45);
    group.add(police);

    const policeBody = new THREE.Group();
    police.add(policeBody);

    // Torso and vest.
    policeBody.add(
        createMesh(new THREE.CapsuleGeometry(0.28, 0.3, 7, 20), mats.navy, {
            position: [0, 1.4, 0],
            scale: [1.11, 1.02, 0.78],
        })
    );
    policeBody.add(
        createMesh(roundedBoxGeometry(0.48, 0.58, 0.12, 0.05, 0.015), mats.vest, {
            position: [0, 1.42, 0],
        })
    );

    // Reflective bands around the vest.
    for (const y of [1.25, 1.58]) {
        policeBody.add(
            createMesh(new THREE.BoxGeometry(0.5, 0.045, 0.135), mats.reflective, {
                position: [0, y, 0],
                castShadow: false,
            })
        );
    }

    // Back patch, facing the camera.
    policeBody.add(
        createMesh(
            new THREE.PlaneGeometry(0.3, 0.15),
            new THREE.MeshBasicMaterial({ map: policePatchTexture(), toneMapped: false }),
            { position: [0, 1.5, 0.205], castShadow: false }
        )
    );

    // Belt, radio, holster and flashlight.
    policeBody.add(
        createMesh(new THREE.BoxGeometry(0.49, 0.065, 0.33), mats.navyDark, {
            position: [0, 1.04, 0],
        })
    );
    policeBody.add(
        createMesh(new THREE.BoxGeometry(0.09, 0.07, 0.03), mats.gold, {
            position: [0, 1.04, -0.175],
        })
    );
    policeBody.add(
        createMesh(roundedBoxGeometry(0.12, 0.19, 0.08, 0.02, 0.005), mats.navyDark, {
            position: [0.24, 1.26, 0.12],
        })
    );
    policeBody.add(
        createMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), mats.steel, {
            position: [0.3, 1.42, 0.12],
            rotation: [0, 0, -0.2],
        })
    );
    policeBody.add(
        createMesh(roundedBoxGeometry(0.13, 0.2, 0.09, 0.02, 0.005), mats.navyDark, {
            position: [0.28, 0.89, 0.1],
        })
    );
    policeBody.add(
        createMesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 10), mats.steel, {
            position: [-0.3, 0.94, -0.08],
            rotation: [0.2, 0, 0],
        })
    );

    // Head and cap.
    const policeHead = new THREE.Group();
    policeHead.position.set(0, 1.99, 0);
    policeBody.add(policeHead);

    policeHead.add(
        createMesh(new THREE.CylinderGeometry(0.075, 0.09, 0.13, 12), mats.skin, {
            position: [0, -0.09, 0],
        })
    );
    policeHead.add(
        createMesh(new THREE.SphereGeometry(0.225, 24, 18), mats.skin, {
            position: [0, 0.02, 0],
            scale: [0.96, 1.05, 0.96],
        })
    );
    policeHead.add(
        createMesh(new THREE.SphereGeometry(0.235, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.hair, {
            position: [0, 0.05, 0.01],
            scale: [1, 0.72, 1],
        })
    );
    for (const side of [-1, 1]) {
        policeHead.add(
            createMesh(new THREE.SphereGeometry(0.04, 10, 8), mats.skin, {
                position: [side * 0.22, 0.01, 0],
                scale: [0.55, 1, 0.8],
            })
        );
        policeHead.add(
            createMesh(new THREE.BoxGeometry(0.055, 0.012, 0.014), mats.hair, {
                position: [side * 0.075, 0.075, -0.208],
                rotation: [0, 0, side * 0.08],
                castShadow: false,
            })
        );
    }
    policeHead.add(
        createMesh(new THREE.BoxGeometry(0.065, 0.052, 0.045), mats.nose, {
            position: [0, -0.03, -0.218],
            castShadow: false,
        })
    );
    policeHead.add(
        createMesh(new THREE.BoxGeometry(0.1, 0.012, 0.014), mats.furDark, {
            position: [0, -0.12, -0.204],
            castShadow: false,
        })
    );

    // Peaked cap.
    policeHead.add(
        createMesh(new THREE.CylinderGeometry(0.235, 0.245, 0.1, 24), mats.navyDark, {
            position: [0, 0.22, 0],
        })
    );
    policeHead.add(
        createMesh(new THREE.SphereGeometry(0.238, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.navy, {
            position: [0, 0.27, 0],
            scale: [1, 0.6, 1],
        })
    );
    policeHead.add(
        createMesh(roundedBoxGeometry(0.34, 0.035, 0.16, 0.05, 0.008), mats.navyDark, {
            position: [0, 0.225, -0.2],
            rotation: [-0.12, 0, 0],
        })
    );
    policeHead.add(
        createMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), mats.gold, {
            position: [0, 0.24, -0.09],
            rotation: [Math.PI / 2, 0, 0],
            castShadow: false,
        })
    );

    // Shoulder patch and epaulettes.
    for (const side of [-1, 1]) {
        policeBody.add(
            createMesh(roundedBoxGeometry(0.13, 0.045, 0.24, 0.02, 0.005), mats.navyDark, {
                position: [side * 0.33, 1.62, 0],
            })
        );
    }

    // Arms.
    const policeArms = {};
    for (const side of [-1, 1]) {
        const key = side < 0 ? "L" : "R";
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.36, 1.63, 0);
        policeBody.add(shoulder);

        shoulder.add(
            createMesh(limbGeometry(0.095, 0.25), mats.navy, {
                position: [0, -0.015, 0],
                scale: [1, 1, 0.9],
            })
        );
        shoulder.add(
            createMesh(new THREE.TorusGeometry(0.098, 0.012, 6, 18), mats.reflective, {
                position: [0, -0.19, 0],
                rotation: [Math.PI / 2, 0, 0],
                castShadow: false,
            })
        );

        const elbow = new THREE.Group();
        elbow.position.set(0, -0.43, 0);
        shoulder.add(elbow);

        elbow.add(
            createMesh(limbGeometry(0.078, 0.22), mats.navy, {
                position: [0, 0, 0],
                scale: [1, 1, 0.9],
            })
        );
        elbow.add(
            createMesh(new THREE.CylinderGeometry(0.075, 0.068, 0.055, 12), mats.navyDark, {
                position: [0, -0.31, 0],
            })
        );
        elbow.add(
            createMesh(new THREE.SphereGeometry(0.072, 12, 10), mats.skin, {
                position: [0, -0.37, 0],
                scale: [0.9, 1.1, 0.8],
            })
        );

        policeArms[key] = { shoulder, elbow };
    }

    // Flashlight in the left hand.
    policeArms.L.elbow.add(
        createMesh(new THREE.CylinderGeometry(0.035, 0.042, 0.2, 10), mats.navyDark, {
            position: [0, -0.47, -0.02],
            rotation: [0.2, 0, 0],
        })
    );
    policeArms.L.elbow.add(
        createMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 12), mats.flashlight, {
            position: [0, -0.57, -0.07],
            rotation: [0.2, 0, 0],
            castShadow: false,
        })
    );

    // Legs and boots.
    const policeLegs = {};
    for (const side of [-1, 1]) {
        const key = side < 0 ? "L" : "R";
        const hip = new THREE.Group();
        hip.position.set(side * 0.16, 1.0, 0);
        policeBody.add(hip);

        hip.add(
            createMesh(limbGeometry(0.112, 0.27), mats.navy, {
                position: [0, 0, 0],
                scale: [1, 1, 0.95],
            })
        );

        const knee = new THREE.Group();
        knee.position.set(0, -0.46, 0);
        hip.add(knee);

        knee.add(
            createMesh(limbGeometry(0.09, 0.27), mats.navy, {
                position: [0, 0, 0],
                scale: [1, 1, 0.9],
            })
        );

        const foot = new THREE.Group();
        foot.position.set(0, -0.44, 0);
        knee.add(foot);

        foot.add(
            createMesh(roundedBoxGeometry(0.17, 0.17, 0.34, 0.05, 0.012), mats.boot, {
                position: [0, -0.02, -0.06],
            })
        );
        foot.add(
            createMesh(roundedBoxGeometry(0.17, 0.055, 0.38, 0.03, 0.008), mats.navyDark, {
                position: [0, -0.105, -0.07],
            })
        );
        foot.add(
            createMesh(new THREE.BoxGeometry(0.18, 0.014, 0.34), mats.reflective, {
                position: [0, -0.075, -0.07],
                castShadow: false,
            })
        );

        policeLegs[key] = { hip, knee, foot };
    }

    // A soft volumetric-looking flashlight cone and shoulder beacons make
    // the officer read as a real pursuing unit in the chase.
    const beamMaterial = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
    });
    const flashlightBeam = new THREE.Mesh(
        new THREE.ConeGeometry(0.52, 3.9, 20, 1, true),
        beamMaterial
    );
    flashlightBeam.rotation.x = Math.PI / 2;
    flashlightBeam.position.set(-0.34, 1.2, -1.95);
    flashlightBeam.renderOrder = 4;
    policeBody.add(flashlightBeam);

    const flashlightGlow = new THREE.PointLight(0xfacc15, 1.6, 5.4, 2);
    flashlightGlow.position.set(-0.34, 1.2, -0.18);
    policeBody.add(flashlightGlow);

    const beaconMats = [
        new THREE.MeshStandardMaterial({
            color: 0x3b82f6,
            emissive: 0x2563eb,
            emissiveIntensity: 2.2,
            roughness: 0.28,
        }),
        new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xdc2626,
            emissiveIntensity: 2.2,
            roughness: 0.28,
        }),
    ];
    for (const side of [-1, 1]) {
        policeBody.add(
            createMesh(new THREE.SphereGeometry(0.045, 10, 8), beaconMats[side < 0 ? 0 : 1], {
                position: [side * 0.29, 1.62, 0.18],
                castShadow: false,
            })
        );
    }

    /* ============================================================== *
     *  K-9 dog
     * ============================================================== */
    const dog = new THREE.Group();
    dog.position.set(4.0, 0.12, 5.8);
    dog.scale.setScalar(0.94);
    group.add(dog);

    const dogBody = new THREE.Group();
    dog.add(dogBody);

    // Barrel chest and hindquarters.
    dogBody.add(
        createMesh(new THREE.CapsuleGeometry(0.235, 0.5, 7, 18), mats.fur, {
            position: [0, 0.72, 0],
            rotation: [Math.PI / 2, 0, 0],
            scale: [1.05, 1, 0.95],
        })
    );
    dogBody.add(
        createMesh(new THREE.SphereGeometry(0.25, 18, 14), mats.fur, {
            position: [0, 0.74, -0.33],
            scale: [1.04, 1.02, 1.06],
        })
    );
    dogBody.add(
        createMesh(roundedBoxGeometry(0.34, 0.14, 0.58, 0.06, 0.01), mats.furDark, {
            position: [0, 0.91, 0.04],
            rotation: [0.03, 0, 0],
        })
    );

    // Neck and head.
    const dogHead = new THREE.Group();
    dogHead.position.set(0, 0.9, -0.56);
    dogBody.add(dogHead);

    dogHead.add(
        createMesh(new THREE.CylinderGeometry(0.13, 0.17, 0.25, 14), mats.fur, {
            position: [0, -0.02, 0.06],
            rotation: [-0.55, 0, 0],
        })
    );
    dogHead.add(
        createMesh(new THREE.SphereGeometry(0.2, 20, 16), mats.fur, {
            position: [0, 0.04, -0.08],
            scale: [1.02, 1, 1.12],
        })
    );
    dogHead.add(
        createMesh(roundedBoxGeometry(0.17, 0.14, 0.27, 0.06, 0.012), mats.furLight, {
            position: [0, -0.01, -0.29],
        })
    );
    dogHead.add(
        createMesh(new THREE.SphereGeometry(0.05, 10, 8), mats.nose, {
            position: [0, 0.02, -0.43],
            scale: [1.1, 0.85, 0.9],
        })
    );
    dogHead.add(
        createMesh(new THREE.BoxGeometry(0.1, 0.018, 0.03), mats.nose, {
            position: [0, -0.09, -0.4],
            castShadow: false,
        })
    );
    dogHead.add(
        createMesh(roundedBoxGeometry(0.075, 0.11, 0.11, 0.025, 0.006), mats.tongue, {
            position: [0, -0.14, -0.34],
            rotation: [0.5, 0, 0],
            castShadow: false,
        })
    );

    // Eyes and ears.
    for (const side of [-1, 1]) {
        dogHead.add(
            createMesh(new THREE.SphereGeometry(0.025, 10, 8), mats.nose, {
                position: [side * 0.08, 0.09, -0.23],
                castShadow: false,
            })
        );
        const ear = new THREE.Group();
        ear.position.set(side * 0.13, 0.17, -0.03);
        ear.rotation.set(-0.2, 0, side * 0.28);
        dogHead.add(ear);
        ear.add(
            createMesh(new THREE.ConeGeometry(0.075, 0.23, 4), mats.furDark, {
                position: [0, 0.09, 0],
                rotation: [0, 0, 0.12],
            })
        );
    }

    // Collar and tag.
    dogHead.add(
        createMesh(new THREE.TorusGeometry(0.155, 0.027, 8, 20), mats.collar, {
            position: [0, -0.16, 0.12],
            rotation: [Math.PI / 2 - 0.3, 0, 0],
            castShadow: false,
        })
    );
    dogHead.add(
        createMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 12), mats.gold, {
            position: [0, -0.28, 0.06],
            rotation: [Math.PI / 2, 0, 0],
            castShadow: false,
        })
    );

    // Four legs.
    const dogLegs = [];
    const dogLegData = [
        { key: "FL", x: -0.18, z: -0.3, front: true },
        { key: "FR", x: 0.18, z: -0.3, front: true },
        { key: "BL", x: -0.18, z: 0.32, front: false },
        { key: "BR", x: 0.18, z: 0.32, front: false },
    ];
    for (const data of dogLegData) {
        const hip = new THREE.Group();
        hip.position.set(data.x, 0.66, data.z);
        dogBody.add(hip);

        // Upper leg.
        hip.add(
            createMesh(limbGeometry(0.062, 0.17), mats.fur, {
                position: [0, 0, 0],
            })
        );

        // Hinged knee gives the gallop a proper fold instead of a stiff swing.
        const knee = new THREE.Group();
        knee.position.set(0, -0.19, 0);
        hip.add(knee);
        knee.add(
            createMesh(limbGeometry(0.048, 0.15), mats.fur, {
                position: [0, 0, 0],
            })
        );
        knee.add(
            createMesh(roundedBoxGeometry(0.13, 0.06, 0.18, 0.03, 0.008), mats.furDark, {
                position: [0, -0.22, -0.035],
            })
        );

        dogLegs.push({ ...data, hip, knee });
    }

    // Tail.
    const dogTail = new THREE.Group();
    dogTail.position.set(0, 0.86, 0.46);
    dogTail.rotation.x = -0.95;
    dogBody.add(dogTail);
    dogTail.add(
        createMesh(new THREE.CapsuleGeometry(0.045, 0.4, 5, 10), mats.furDark, {
            position: [0, 0.23, 0],
            rotation: [0, 0, 0],
        })
    );
    dogTail.add(
        createMesh(new THREE.CapsuleGeometry(0.036, 0.12, 4, 8), mats.furLight, {
            position: [0, 0.48, 0],
        })
    );

    // Small K-9 harness.
    dogBody.add(
        createMesh(roundedBoxGeometry(0.4, 0.08, 0.42, 0.03, 0.008), mats.navyDark, {
            position: [0, 0.82, 0.05],
        })
    );
    dogBody.add(
        createMesh(new THREE.BoxGeometry(0.045, 0.1, 0.24), mats.reflective, {
            position: [0, 0.88, 0.05],
            castShadow: false,
        })
    );

    const dogLedMat = new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.8,
        roughness: 0.25,
    });
    dogBody.add(
        createMesh(new THREE.BoxGeometry(0.36, 0.032, 0.06), dogLedMat, {
            position: [0, 0.94, 0.06],
            castShadow: false,
        })
    );

    /* ============================================================== *
     *  Animation
     * ============================================================== */
    let policePhase = Math.random() * Math.PI * 2;
    let dogPhase = Math.random() * Math.PI * 2;
    let catchAmount = 0;
    let heat = 0;
    let pursuit = false;
    let hopTimer = 0;
    let wasAirborne = false;
    let previousPlayerX = 0;
    let playerVX = 0;

    const smoothStep = (value) => value * value * (3 - 2 * value);

    function mistake() {
        // Every hit heats the pursuit up; the third mistake lets them pounce.
        heat = clamp(heat + 0.34 + heat * 0.1, 0, 1);
        pursuit = true;
        return { heat, caught: heat >= 0.999 };
    }

    function getHeat() {
        return heat;
    }

    function reset() {
        heat = 0;
        catchAmount = 0;
        pursuit = false;
        hopTimer = 0;
        wasAirborne = false;
        previousPlayerX = 0;
        playerVX = 0;
        policePhase = Math.random() * Math.PI * 2;
        dogPhase = Math.random() * Math.PI * 2;

        group.visible = false;
        police.position.set(-4.15, 0.1, 5.45);
        dog.position.set(4.0, 0.12, 5.8);
        police.rotation.set(0, 0, 0);
        dog.rotation.set(0, 0, 0);
        policeBody.position.set(0, 0, 0);
        policeBody.rotation.set(0, 0, 0);
        dogBody.position.set(0, 0, 0);
        dogBody.rotation.set(0, 0, 0);
    }

    function updatePolicePose(dt, running, airborne, sliding) {
        const swing = Math.sin(policePhase);
        const urgency = clamp((heat - 0.1) / 0.9, 0, 1);
        let hipL = swing * 0.86;
        let hipR = -swing * 0.86;
        let kneeL = 0.12 + Math.max(0, -Math.sin(policePhase + 0.35)) * 1.05;
        let kneeR = 0.12 + Math.max(0, -Math.sin(policePhase + Math.PI + 0.35)) * 1.05;
        let armL = -swing * 0.72;
        let armR = swing * 0.72;
        let elbowL = 0.45;
        let elbowR = 0.45;
        let bob = Math.abs(Math.sin(policePhase)) * 0.055;
        let lean = -0.08 - urgency * 0.13;

        if (running && airborne) {
            // Leap after the runner instead of gliding through the air.
            hipL = 0.78;
            hipR = -0.22;
            kneeL = 1.28;
            kneeR = 0.72;
            armL = -1.05;
            armR = 1.0;
            elbowL = 0.28;
            elbowR = 0.3;
            bob = 0.09;
            lean = -0.2;
        } else if (running && sliding) {
            hipL = 0.58;
            hipR = -0.44;
            kneeL = 0.94;
            kneeR = 0.62;
            armL = -0.42;
            armR = 0.58;
            elbowL = 0.58;
            elbowR = 0.42;
            bob = -0.17;
            lean = -0.3;
        }

        if (!running) {
            if (catchAmount > 0.02) {
                hipL = 0.38;
                hipR = -0.26;
                kneeL = 0.42;
                kneeR = 0.22;
                armL = 1.35;
                armR = 1.45;
                elbowL = 0.1;
                elbowR = 0.08;
                bob = 0.03;
                lean = -0.34;
            } else {
                hipL = 0.04;
                hipR = -0.03;
                kneeL = 0.1;
                kneeR = 0.08;
                armL = 0.06;
                armR = -0.04;
                elbowL = 0.2;
                elbowR = 0.22;
                bob = Math.sin(policePhase * 0.8) * 0.008;
                lean = -0.02;
            }
        }

        const rate = running ? 15 : 8;
        policeLegs.L.hip.rotation.x = damp(policeLegs.L.hip.rotation.x, hipL, rate, dt);
        policeLegs.R.hip.rotation.x = damp(policeLegs.R.hip.rotation.x, hipR, rate, dt);
        policeLegs.L.knee.rotation.x = damp(policeLegs.L.knee.rotation.x, kneeL, rate, dt);
        policeLegs.R.knee.rotation.x = damp(policeLegs.R.knee.rotation.x, kneeR, rate, dt);
        policeLegs.L.foot.rotation.x = damp(
            policeLegs.L.foot.rotation.x,
            -hipL * 0.42 - 0.05,
            12,
            dt
        );
        policeLegs.R.foot.rotation.x = damp(
            policeLegs.R.foot.rotation.x,
            -hipR * 0.42 - 0.05,
            12,
            dt
        );

        policeArms.L.shoulder.rotation.x = damp(policeArms.L.shoulder.rotation.x, armL, rate, dt);
        policeArms.R.shoulder.rotation.x = damp(policeArms.R.shoulder.rotation.x, armR, rate, dt);
        policeArms.L.elbow.rotation.x = damp(policeArms.L.elbow.rotation.x, elbowL, rate, dt);
        policeArms.R.elbow.rotation.x = damp(policeArms.R.elbow.rotation.x, elbowR, rate, dt);
        policeArms.L.shoulder.rotation.z = damp(policeArms.L.shoulder.rotation.z, -0.35, 8, dt);
        policeArms.R.shoulder.rotation.z = damp(policeArms.R.shoulder.rotation.z, 0.35, 8, dt);

        policeBody.position.y = damp(policeBody.position.y, bob, 12, dt);
        policeBody.rotation.x = damp(policeBody.rotation.x, lean, 9, dt);
        policeBody.rotation.y = damp(
            policeBody.rotation.y,
            running ? Math.sin(policePhase) * 0.045 : 0,
            8,
            dt
        );
        policeBody.rotation.z = damp(
            policeBody.rotation.z,
            running ? clamp(playerVX * 0.018, -0.22, 0.22) : 0,
            8,
            dt
        );
        policeHead.rotation.x = damp(policeHead.rotation.x, running ? -0.05 : 0.02, 7, dt);
        policeHead.rotation.y = damp(
            policeHead.rotation.y,
            running ? Math.sin(policePhase + 0.6) * 0.05 : 0,
            6,
            dt
        );
    }

    function updateDogPose(dt, running, airborne, sliding) {
        let bob = Math.abs(Math.sin(dogPhase * 2)) * 0.065;
        let lean = -0.03 - clamp(heat, 0, 1) * 0.06;
        let tailLift = -0.95;
        let tailWag = Math.sin(dogPhase * 2.4) * 0.35;

        if (running && airborne) {
            bob += 0.08;
            lean = -0.16;
            tailLift = -0.55;
        } else if (running && sliding) {
            bob = -0.07;
            lean = 0.08;
            tailLift = -0.7;
        }

        if (!running) {
            if (catchAmount > 0.02) {
                bob = 0.05;
                lean = -0.26;
                tailLift = -0.45;
                tailWag = 0.08;
            } else {
                bob = Math.sin(dogPhase * 0.7) * 0.01;
                lean = 0;
                tailLift = -1.05;
                tailWag = Math.sin(dogPhase * 0.9) * 0.2;
            }
        }

        for (const leg of dogLegs) {
            const phase = leg.front ? dogPhase : dogPhase + Math.PI * 0.85;
            const swing = Math.sin(phase);
            const stride = running ? (leg.front ? 0.9 : 0.74) : 0.06;
            const target = leg.front ? swing * stride : -swing * stride;
            leg.hip.rotation.x = damp(leg.hip.rotation.x, target, running ? 16 : 7, dt);

            const kneeTarget = running
                ? 0.1 + Math.max(0, -Math.sin(phase + 0.35)) * 1.1
                : 0.05;
            leg.knee.rotation.x = damp(leg.knee.rotation.x, kneeTarget, running ? 18 : 8, dt);
        }

        dogBody.position.y = damp(dogBody.position.y, bob, 12, dt);
        dogBody.rotation.x = damp(dogBody.rotation.x, lean, 9, dt);
        dogBody.rotation.z = damp(
            dogBody.rotation.z,
            running
                ? Math.sin(dogPhase) * 0.045 + clamp(playerVX * 0.02, -0.2, 0.2)
                : 0,
            8,
            dt
        );
        dogHead.rotation.x = damp(
            dogHead.rotation.x,
            running ? Math.sin(dogPhase * 2) * 0.07 - 0.06 : 0.05,
            8,
            dt
        );
        dogHead.rotation.y = damp(
            dogHead.rotation.y,
            running ? Math.sin(dogPhase) * 0.08 : 0,
            6,
            dt
        );
        dogTail.rotation.x = damp(dogTail.rotation.x, tailLift, 7, dt);
        dogTail.rotation.y = damp(dogTail.rotation.y, tailWag, 8, dt);
    }

    function update(dt, ctx) {
        const playing = ctx.mode === "playing";

        // A clean run slowly cools the pursuit down until they give up.
        if (playing) {
            const cleanTime = Math.max(0, (ctx.cleanTime || 0) - 0.9);
            if (cleanTime > 0) {
                const relief = 0.03 + Math.min(0.04, cleanTime * 0.008);
                heat = clamp(heat - dt * relief, 0, 1);
            }
            if (heat <= 0.01) pursuit = false;
        }

        // A direct crash (e.g. into a train) never brings the chase on screen.
        const active = pursuit && (heat > 0.01 || ctx.mode === "over");
        group.visible = active;
        if (!active) {
            previousPlayerX = ctx.playerX ?? 0;
            playerVX = damp(playerVX, 0, 8, dt);
            return { heat, catchAmount, active: false };
        }

        if (ctx.mode === "over") {
            catchAmount = Math.min(1, catchAmount + dt * 2.6);
        } else {
            catchAmount = Math.max(0, catchAmount - dt * 2.2);
        }

        const playerX = ctx.playerX ?? 0;
        const playerZ = ctx.playerZ ?? 3.2;
        if (dt > 0) {
            const rawVX = (playerX - previousPlayerX) / dt;
            playerVX = damp(playerVX, clamp(rawVX, -16, 16), 9, dt);
        }
        previousPlayerX = playerX;

        // Mirror the runner's hops with a short chase-unit jump.
        if (ctx.airborne && !wasAirborne) hopTimer = 0.0001;
        wasAirborne = !!ctx.airborne;
        if (hopTimer > 0) {
            hopTimer += dt / 0.55;
            if (hopTimer >= 1) hopTimer = 0;
        }
        const hop = hopTimer > 0 ? Math.sin(hopTimer * Math.PI) * 0.34 : 0;

        const speedNorm = clamp(((ctx.speed || 0) - 16) / 20, 0, 1);
        const urgency = clamp((heat - 0.1) / 0.9, 0, 1);
        const runRate = playing ? 8.5 + speedNorm * 3 + urgency * 4.5 : 3;

        policePhase += dt * runRate;
        dogPhase += dt * (playing ? runRate * 1.28 : 3.4);

        // Stay in the runner's lane, just behind and to either side, then close in.
        const sideOffset = THREE.MathUtils.lerp(1.45, 0.75, urgency);
        const backOffset = THREE.MathUtils.lerp(2.9, 1.25, urgency);
        const catchEase = smoothStep(catchAmount);

        const policeTargetX = THREE.MathUtils.lerp(playerX - sideOffset, playerX - 0.55, catchEase);
        const policeTargetZ = THREE.MathUtils.lerp(playerZ + backOffset, playerZ + 0.42, catchEase);
        const dogTargetX = THREE.MathUtils.lerp(playerX + sideOffset * 0.7, playerX + 0.6, catchEase);
        const dogTargetZ = THREE.MathUtils.lerp(playerZ + backOffset + 0.35, playerZ + 0.72, catchEase);

        police.position.x = damp(police.position.x, policeTargetX, 7, dt);
        police.position.z = damp(
            police.position.z,
            policeTargetZ + Math.sin(policePhase * 0.6) * 0.035,
            8,
            dt
        );
        police.position.y = damp(police.position.y, 0.1 + hop + catchEase * 0.04, 10, dt);

        dog.position.x = damp(dog.position.x, dogTargetX, 8, dt);
        dog.position.z = damp(
            dog.position.z,
            dogTargetZ + Math.sin(dogPhase * 0.7) * 0.045,
            9,
            dt
        );
        dog.position.y = damp(dog.position.y, 0.12 + hop * 0.7 + catchEase * 0.12, 10, dt);

        // Turn slightly into lane cuts so the unit tracks the runner rather than sliding.
        police.rotation.y = damp(police.rotation.y, clamp(-playerVX * 0.012, -0.16, 0.16), 6, dt);
        dog.rotation.y = damp(dog.rotation.y, clamp(-playerVX * 0.016, -0.2, 0.2), 7, dt);

        // Alternating red/blue shoulder beacons and a breathing flashlight.
        const beaconPulse = Math.sin(policePhase * 2.2);
        beaconMats[0].emissiveIntensity = 1.1 + Math.max(0, beaconPulse) * (3.8 + urgency * 2);
        beaconMats[1].emissiveIntensity = 1.1 + Math.max(0, -beaconPulse) * (3.8 + urgency * 2);
        flashlightGlow.intensity = 1.3 + Math.sin(policePhase * 1.7) * 0.35 + catchEase * 1.2;
        beamMaterial.opacity = 0.08 + (playing ? 0.035 : 0.09) + catchEase * 0.08;
        dogLedMat.emissiveIntensity = 2.2 + Math.sin(dogPhase * 2.4) * 0.8 + catchEase * 1.5;

        updatePolicePose(dt, playing, !!ctx.airborne, !!ctx.sliding);
        updateDogPose(dt, playing, !!ctx.airborne, !!ctx.sliding);

        return { heat, catchAmount, active: true };
    }

    return { group, police, dog, reset, update, mistake, getHeat };
}
