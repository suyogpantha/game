import * as THREE from "three";
import {
    asphaltTexture,
    roughnessTexture,
    concreteTexture,
    sleeperTexture,
    windowTexture,
    billboardTexture,
    glowTexture,
} from "./textures.js";
import { createMesh, createBlobShadow } from "./geometry.js";

/* ------------------------------------------------------------------ *
 *  World: bright, colorful railway district.
 *  All geometry is procedural and all materials are PBR.
 * ------------------------------------------------------------------ */

const RAIL_X = [-3.25, -1.75, -0.75, 0.75, 1.75, 3.25];
const LANE_X = [-2.5, 0, 2.5];

function buildEnvironmentMap(renderer) {
    const envScene = new THREE.Scene();
    const geometry = new THREE.BoxGeometry(1, 1, 1);

    const panel = (color, intensity, position, scale) => {
        const material = new THREE.MeshBasicMaterial({ color });
        material.color.multiplyScalar(intensity);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.scale.set(...scale);
        envScene.add(mesh);
    };

    // Dark sky dome-ish backdrop.
    panel(0x93c5fd, 0.55, [0, 20, -30], [90, 50, 1]);
    panel(0xbfdbfe, 0.35, [0, -12, 0], [80, 1, 80]);
    // Warm horizon.
    panel(0xfbbf24, 1.2, [-16, 4, -20], [22, 7, 1]);
    // Color accents.
    panel(0x34d399, 1.1, [18, 7, 2], [2.4, 12, 5]);
    panel(0x60a5fa, 1.0, [-18, 8, 6], [2.4, 10, 5]);
    panel(0xf472b6, 1.0, [9, 3, 16], [6, 4, 1]);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromScene(envScene, 0.045);
    pmrem.dispose();
    geometry.dispose();
    envScene.traverse((object) => {
        if (object.isMesh) object.material.dispose();
    });
    return target.texture;
}

function createSky(scene) {
    const sky = new THREE.Mesh(
        new THREE.SphereGeometry(320, 40, 24),
        new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            uniforms: {
                topColor: { value: new THREE.Color(0x4aa7ff) },
                midColor: { value: new THREE.Color(0x87ceeb) },
                horizonColor: { value: new THREE.Color(0xfff2d6) },
                sunColor: { value: new THREE.Color(0xffe08a) },
                sunDir: { value: new THREE.Vector3(0.24, 0.2, -0.96).normalize() },
            },
            vertexShader: /* glsl */ `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform vec3 topColor;
                uniform vec3 midColor;
                uniform vec3 horizonColor;
                uniform vec3 sunColor;
                uniform vec3 sunDir;
                varying vec3 vWorldPosition;

                void main() {
                    vec3 dir = normalize(vWorldPosition);
                    float h = clamp(dir.y, 0.0, 1.0);
                    vec3 color = mix(horizonColor, midColor, smoothstep(0.0, 0.34, h));
                    color = mix(color, topColor, smoothstep(0.26, 0.9, h));

                    float sun = pow(max(dot(dir, normalize(sunDir)), 0.0), 42.0);
                    float halo = pow(max(dot(dir, normalize(sunDir)), 0.0), 6.0);
                    color += sunColor * sun * 1.15;
                    color += sunColor * halo * 0.22;

                    float haze = exp(-abs(dir.y) * 10.0);
                    color += vec3(1.0, 0.94, 0.82) * haze * 0.08;

                    gl_FragColor = vec4(color, 1.0);
                }
            `,
        })
    );
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    scene.add(sky);
}

function createSun(scene, glowMap) {
    const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: glowMap,
            color: 0xffd36b,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        })
    );
    halo.position.set(66, 30, -256);
    halo.scale.set(150, 150, 1);
    scene.add(halo);

    const core = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: glowMap,
            color: 0xfff1b8,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        })
    );
    core.position.set(66, 30, -255);
    core.scale.set(34, 34, 1);
    scene.add(core);
}

function createStars(scene) {
    const count = 340;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const radius = 240 + Math.random() * 55;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.42;
        positions[i * 3] = Math.cos(theta) * Math.sin(phi) * radius;
        positions[i * 3 + 1] = Math.cos(phi) * radius;
        positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.9,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        fog: false,
    });
    scene.add(new THREE.Points(geometry, material));
}

function createTrack(scene) {
    const world = {};

    const asphaltMap = asphaltTexture();
    asphaltMap.repeat.set(4, 48);
    const asphaltRough = roughnessTexture();
    asphaltRough.repeat.set(4, 48);
    const concreteMap = concreteTexture();
    concreteMap.repeat.set(2, 60);

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(520, 620),
        new THREE.MeshStandardMaterial({
            map: asphaltMap,
            roughnessMap: asphaltRough,
            color: 0xbec6cf,
            roughness: 0.92,
            metalness: 0.08,
        })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.32, -150);
    ground.receiveShadow = true;
    scene.add(ground);

    // Streets outside the play area, reaching to the colorful houses.
    const streetMat = new THREE.MeshStandardMaterial({
        color: 0x6b7280,
        roughness: 0.95,
        metalness: 0.03,
    });
    const curbMat = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.9,
        metalness: 0.02,
    });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf3f4f6 });

    for (const side of [-1, 1]) {
        const street = new THREE.Mesh(new THREE.PlaneGeometry(24, 620), streetMat);
        street.rotation.x = -Math.PI / 2;
        street.position.set(side * 23.5, -0.24, -150);
        street.receiveShadow = true;
        scene.add(street);

        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 620), curbMat);
        curb.position.set(side * 11.75, -0.16, -150);
        curb.receiveShadow = true;
        scene.add(curb);

        // Dashed center line down the street.
        for (let z = 28; z > -320; z -= 6) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 2.2), lineMat);
            dash.rotation.x = -Math.PI / 2;
            dash.position.set(side * 23.5, -0.235, z);
            scene.add(dash);
        }
    }

    const ballast = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 0.32, 300),
        new THREE.MeshStandardMaterial({
            map: asphaltMap.clone(),
            roughnessMap: asphaltRough.clone(),
            color: 0x9aa3ae,
            roughness: 0.98,
            metalness: 0.04,
        })
    );
    ballast.material.map.repeat.set(3, 52);
    ballast.material.roughnessMap.repeat.set(3, 52);
    ballast.position.set(0, -0.21, -115);
    ballast.receiveShadow = true;
    scene.add(ballast);

    if (ballast.material.map !== asphaltMap) {
        ballast.material.map.needsUpdate = true;
        ballast.material.roughnessMap.needsUpdate = true;
    }

    // Side platforms.
    const platformMat = new THREE.MeshStandardMaterial({
        map: concreteMap,
        color: 0xc4ccd6,
        roughness: 0.78,
        metalness: 0.06,
    });
    for (const side of [-1, 1]) {
        const platform = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.55, 300), platformMat);
        platform.position.set(side * 8.25, -0.11, -115);
        platform.castShadow = true;
        platform.receiveShadow = true;
        scene.add(platform);

        const edge = new THREE.Mesh(
            new THREE.BoxGeometry(0.3, 0.028, 300),
            new THREE.MeshStandardMaterial({
                color: 0xf59e0b,
                roughness: 0.65,
                metalness: 0.05,
                emissive: 0x7a4200,
                emissiveIntensity: 0.08,
            })
        );
        edge.position.set(side * 5.08, 0.175, -115);
        scene.add(edge);

        const gap = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.03, 300),
            new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 1 })
        );
        gap.position.set(side * 4.92, 0.05, -115);
        scene.add(gap);
    }

    // Rails with a raised head to catch the light.
    const railBodyMat = new THREE.MeshStandardMaterial({
        color: 0x7b8794,
        metalness: 0.92,
        roughness: 0.46,
        envMapIntensity: 1.0,
    });
    const railHeadMat = new THREE.MeshStandardMaterial({
        color: 0xe5edf7,
        metalness: 1.0,
        roughness: 0.2,
        envMapIntensity: 1.7,
    });
    const railWeb = new THREE.BoxGeometry(0.09, 0.12, 300);
    const railHead = new THREE.BoxGeometry(0.16, 0.055, 300);
    for (const x of RAIL_X) {
        const web = new THREE.Mesh(railWeb, railBodyMat);
        web.position.set(x, 0.1, -115);
        web.receiveShadow = true;
        scene.add(web);

        const head = new THREE.Mesh(railHead, railHeadMat);
        head.position.set(x, 0.18, -115);
        scene.add(head);
    }

    // Sleepers (instanced and recycled toward the camera).
    const sleeperGeometry = new THREE.BoxGeometry(9.2, 0.14, 0.56);
    const sleeperMaterial = new THREE.MeshStandardMaterial({
        map: sleeperTexture(),
        color: 0x8b7355,
        roughness: 0.94,
        metalness: 0.04,
    });
    const sleeperCount = 84;
    const sleeperSpacing = 2.4;
    const sleepers = new THREE.InstancedMesh(sleeperGeometry, sleeperMaterial, sleeperCount);
    sleepers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sleepers.frustumCulled = false;
    sleepers.receiveShadow = true;
    const sleeperZs = [];
    for (let i = 0; i < sleeperCount; i++) {
        sleeperZs.push(24 - i * sleeperSpacing);
    }
    const dummy = new THREE.Object3D();
    const syncSleepers = () => {
        for (let i = 0; i < sleeperCount; i++) {
            dummy.position.set(0, 0.02, sleeperZs[i]);
            dummy.updateMatrix();
            sleepers.setMatrixAt(i, dummy.matrix);
        }
        sleepers.instanceMatrix.needsUpdate = true;
    };
    syncSleepers();
    scene.add(sleepers);

    world.sleeperZs = sleeperZs;
    world.sleeperCount = sleeperCount;
    world.sleeperSpacing = sleeperSpacing;
    world.syncSleepers = syncSleepers;
    world.sleepers = sleepers;

    return world;
}

function createStreetlight(side, shared) {
    const group = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({
        color: 0x374151,
        metalness: 0.85,
        roughness: 0.38,
    });

    const base = createMesh(new THREE.CylinderGeometry(0.19, 0.24, 0.28, 12), poleMat, {
        position: [0, 0.14, 0],
    });
    const pole = createMesh(new THREE.CylinderGeometry(0.065, 0.1, 5.2, 12), poleMat, {
        position: [0, 2.7, 0],
    });
    group.add(base, pole);

    const armOffset = -side * 1.45;
    const arm = createMesh(new THREE.BoxGeometry(Math.abs(armOffset), 0.09, 0.09), poleMat, {
        position: [armOffset / 2, 5.28, 0],
    });
    group.add(arm);

    const brace = createMesh(new THREE.CylinderGeometry(0.035, 0.035, 1.55, 8), poleMat, {
        position: [armOffset * 0.46, 4.78, 0],
        rotation: [0, 0, side * 0.72],
    });
    group.add(brace);

    const housing = createMesh(
        new THREE.BoxGeometry(0.7, 0.15, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.55, roughness: 0.45 }),
        { position: [armOffset, 5.18, 0] }
    );
    group.add(housing);

    const lens = createMesh(
        new THREE.BoxGeometry(0.58, 0.025, 0.22),
        new THREE.MeshStandardMaterial({
            color: 0xfff7cc,
            emissive: 0xffe8a3,
            emissiveIntensity: 1.8,
            roughness: 0.35,
        }),
        { position: [armOffset, 5.09, 0], castShadow: false }
    );
    group.add(lens);

    const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: shared.glowMap,
            color: 0xfff3bf,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    glow.position.set(armOffset, 5.05, 0);
    glow.scale.set(2.4, 2.4, 1);
    group.add(glow);

    group.position.x = side * 7.0;
    return group;
}

function createGantry(shared) {
    const group = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        metalness: 0.8,
        roughness: 0.45,
    });
    const dark = new THREE.MeshStandardMaterial({
        color: 0x374151,
        metalness: 0.5,
        roughness: 0.55,
    });

    for (const side of [-1, 1]) {
        const base = createMesh(new THREE.BoxGeometry(0.5, 0.18, 0.5), dark, {
            position: [side * 7.0, 0.12, 0],
        });
        const post = createMesh(new THREE.BoxGeometry(0.16, 6.2, 0.16), metal, {
            position: [side * 7.0, 3.2, 0],
        });
        group.add(base, post);
    }

    const beam = createMesh(new THREE.BoxGeometry(14.2, 0.2, 0.24), metal, {
        position: [0, 6.2, 0],
    });
    group.add(beam);

    // Truss diagonals.
    for (let i = -3; i <= 3; i++) {
        const diag = createMesh(new THREE.BoxGeometry(2.5, 0.05, 0.05), metal, {
            position: [i * 2.1, 6.38, 0],
            rotation: [0, 0, i % 2 === 0 ? 0.28 : -0.28],
        });
        group.add(diag);
    }

    // Contact-wire insulators and droppers.
    for (const x of LANE_X) {
        const insulator = createMesh(
            new THREE.CylinderGeometry(0.055, 0.055, 0.18, 8),
            new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.45, metalness: 0.15 }),
            { position: [x, 6.05, 0] }
        );
        const dropper = createMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 5), dark, {
            position: [x, 5.73, 0],
        });
        group.add(insulator, dropper);
    }

    // Signal lamp on the right post.
    const signalHousing = createMesh(new THREE.BoxGeometry(0.26, 0.5, 0.18), dark, {
        position: [6.82, 4.1, 0.16],
    });
    const signalLamp = createMesh(
        new THREE.SphereGeometry(0.075, 12, 10),
        new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xb91c1c,
            emissiveIntensity: 1.2,
            roughness: 0.3,
        }),
        { position: [6.82, 4.21, 0.27], castShadow: false }
    );
    group.add(signalHousing, signalLamp);

    const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: shared.glowMap,
            color: 0xef4444,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    glow.position.set(6.82, 4.21, 0.3);
    glow.scale.set(0.9, 0.9, 1);
    group.add(glow);

    return group;
}

function createBillboard(side, shared, index) {
    const ads = [
        ["CITY", "LINE 03", "#0ea5a4"],
        ["RUN", "THE CITY", "#ffcf5c"],
        ["MARKET", "DISTRICT 07", "#f97316"],
        ["METRO", "AFTER DARK", "#8b7bff"],
        ["EXPRESS", "KEEP MOVING", "#2563eb"],
    ];
    const [title, subtitle, accent] = ads[index % ads.length];
    const texture = billboardTexture(title, subtitle, accent);

    const group = new THREE.Group();
    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.9, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.45, roughness: 0.5 })
    );
    group.add(frame);

    const face = new THREE.Mesh(
        new THREE.PlaneGeometry(5.34, 2.64),
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
    );
    face.position.z = 0.13;
    group.add(face);

    const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: shared.glowMap,
            color: accent,
            transparent: true,
            opacity: 0.24,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    glow.position.z = 0.3;
    glow.scale.set(8, 4.4, 1);
    group.add(glow);

    return group;
}

function createBuilding(side, index, shared) {
    const group = new THREE.Group();
    const width = 4.2 + Math.random() * 5.4;
    const depth = 5 + Math.random() * 6.5;
    const height = 11 + Math.random() * 34;
    const material = shared.buildingMaterials[index % shared.buildingMaterials.length];

    const main = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    main.position.y = height / 2;
    main.castShadow = false;
    main.receiveShadow = true;
    group.add(main);

    // Setback tower.
    if (Math.random() < 0.42) {
        const topWidth = width * (0.55 + Math.random() * 0.2);
        const topDepth = depth * (0.55 + Math.random() * 0.2);
        const topHeight = 4 + Math.random() * 11;
        const top = new THREE.Mesh(new THREE.BoxGeometry(topWidth, topHeight, topDepth), material);
        top.position.y = height + topHeight / 2;
        top.receiveShadow = true;
        group.add(top);
    }

    // Rooftop plant.
    if (Math.random() < 0.7) {
        const unit = new THREE.Mesh(
            new THREE.BoxGeometry(1.4 + Math.random() * 1.6, 0.55, 1.2 + Math.random() * 1.4),
            new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.4, roughness: 0.55 })
        );
        unit.position.set((Math.random() - 0.5) * width * 0.4, height + 0.28, (Math.random() - 0.5) * depth * 0.4);
        group.add(unit);
    }

    // Antenna and beacon.
    if (Math.random() < 0.55) {
        const antenna = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.05, 3.2, 6),
            new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.5, roughness: 0.45 })
        );
        antenna.position.set(width * 0.18, height + 1.6, -depth * 0.12);
        group.add(antenna);

        const beacon = new THREE.Mesh(
            new THREE.SphereGeometry(0.09, 8, 8),
            new THREE.MeshStandardMaterial({
                color: 0xef4444,
                emissive: 0xb91c1c,
                emissiveIntensity: 1.1,
                roughness: 0.3,
            })
        );
        beacon.position.set(width * 0.18, height + 3.22, -depth * 0.12);
        group.add(beacon);
    }

    // Occasional large billboard facing the track.
    if (index % 4 === 1 && side * (13 + Math.random() * 10) < 22) {
        const board = createBillboard(side, shared, index + Math.floor(Math.random() * 5));
        board.position.set(-side * (width / 2 + 0.2), height * 0.62, 0);
        board.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
        group.add(board);
    }

    group.position.x = side * (13 + Math.random() * 12);
    group.position.z = 28 - Math.random() * 230;
    group.userData.parallax = 0.32 + Math.random() * 0.28;
    group.userData.side = side;
    return group;
}

function createHouse(side, index, shared) {
    const group = new THREE.Group();
    const width = 5.4 + Math.random() * 2.8;
    const depth = 5.2 + Math.random() * 2.4;
    const height = 4.0 + Math.random() * 2.6;

    const wallMaterial = shared.houseWallMaterials[index % shared.houseWallMaterials.length];
    const roofMaterial = shared.houseRoofMaterials[(index + 3) % shared.houseRoofMaterials.length];
    const trimMaterial = shared.houseTrimMaterials[index % shared.houseTrimMaterials.length];

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMaterial);
    body.position.y = height / 2;
    body.receiveShadow = true;
    group.add(body);

    // Pitched roof.
    const roofHeight = 1.7 + Math.random() * 1.2;
    const roofRadius = (Math.max(width, depth) / Math.SQRT2) * 1.08;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(roofRadius, roofHeight, 4), roofMaterial);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = height + roofHeight / 2 - 0.02;
    group.add(roof);

    // Facade that faces the track.
    const faceX = -side * (width / 2 + 0.03);
    group.add(createMesh(new THREE.BoxGeometry(0.08, 1.55, 0.95), shared.houseDoorMaterial, {
        position: [faceX, 0.78, 0],
        castShadow: false,
    }));
    group.add(createMesh(new THREE.BoxGeometry(0.1, 0.12, 1.15), trimMaterial, {
        position: [faceX, 1.62, 0],
        castShadow: false,
    }));

    for (const z of [-depth * 0.28, depth * 0.28]) {
        group.add(createMesh(new THREE.BoxGeometry(0.08, 0.95, 1.0), shared.houseWindowMaterial, {
            position: [faceX, height * 0.58, z],
            castShadow: false,
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.1, 0.08, 1.12), trimMaterial, {
            position: [faceX, height * 0.58 + 0.52, z],
            castShadow: false,
        }));
    }

    // Small porch light / awning accent.
    group.add(createMesh(new THREE.BoxGeometry(0.12, 0.08, 1.35), trimMaterial, {
        position: [faceX, 1.9, 0],
        castShadow: false,
    }));

    // Chimney on some houses.
    if (index % 2 === 0) {
        const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.3, 0.55), roofMaterial);
        chimney.position.set(width * 0.22, height + roofHeight * 0.45, depth * 0.16);
        group.add(chimney);
    }

    group.position.x = side * (13.5 + Math.random() * 11);
    group.position.z = 28 - Math.random() * 230;
    group.userData.parallax = 0.32 + Math.random() * 0.28;
    group.userData.side = side;
    return group;
}

function createYardHouse(side, index, shared, xOffset) {
    const group = createHouse(side, index, shared);
    group.position.x = side * xOffset;
    group.position.z = 30 - Math.random() * 240;
    group.userData.parallax = 0.22 + Math.random() * 0.18;
    group.scale.setScalar(0.92 + Math.random() * 0.22);
    return group;
}

function createCity(scene, shared) {
    const buildings = [];
    for (const side of [-1, 1]) {
        for (let i = 0; i < 18; i++) {
            const building = i % 3 === 1
                ? createHouse(side, i, shared)
                : createBuilding(side, i, shared);
            scene.add(building);
            buildings.push(building);
        }

        // Extra colorful houses outside the play area for a lively neighborhood.
        for (let i = 0; i < 10; i++) {
            const house = createYardHouse(side, i + 20, shared, 26 + Math.random() * 10);
            scene.add(house);
            buildings.push(house);
        }
    }

    // Far static skyline silhouette.
    const silhouetteMat = new THREE.MeshStandardMaterial({
        color: 0xa7b3c7,
        roughness: 0.95,
        metalness: 0.05,
    });
    for (let i = 0; i < 26; i++) {
        const w = 8 + Math.random() * 18;
        const h = 18 + Math.random() * 60;
        const d = 8 + Math.random() * 16;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), silhouetteMat);
        mesh.position.set((Math.random() - 0.5) * 240, h / 2 - 0.3, -215 - Math.random() * 45);
        scene.add(mesh);
    }

    return buildings;
}

function createWires(scene) {
    const material = new THREE.LineBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.85,
    });
    for (const x of LANE_X) {
        const points = [
            new THREE.Vector3(x, 5.78, 32),
            new THREE.Vector3(x, 5.7, -90),
            new THREE.Vector3(x, 5.78, -240),
        ];
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        scene.add(new THREE.Line(geometry, material));
    }
}

export function createWorld(renderer, scene) {
    scene.fog = new THREE.FogExp2(0xcfe8ff, 0.0065);
    scene.environment = buildEnvironmentMap(renderer);

    createSky(scene);
    const glowMap = glowTexture();
    createSun(scene, glowMap);
    createStars(scene);

    const shared = {
        glowMap,
        buildingMaterials: [0, 1, 2, 3, 4, 5, 6, 7].map((variant) => {
            const map = windowTexture(variant % 4, variant);
            return new THREE.MeshStandardMaterial({
                map,
                emissiveMap: map,
                emissive: 0xfff7d6,
                emissiveIntensity: 0.12,
                color: 0xffffff,
                roughness: 0.86,
                metalness: 0.06,
            });
        }),
        houseWallMaterials: [
            0xffc9a3, 0xffe08a, 0xa8e6cf, 0xc9bcff,
            0xffb3cf, 0x9bd7ff, 0xffd6a5, 0xb8f2c2,
            0xfde68a, 0xfca5a5,
        ].map((color) => new THREE.MeshStandardMaterial({
            color,
            roughness: 0.82,
            metalness: 0.04,
        })),
        houseRoofMaterials: [
            0xd9534f, 0x3d7ee0, 0x2e9e5b, 0x8e44ad,
            0xe8590c, 0x16a085, 0xef6c4d, 0x4f6bed,
            0xdc2626, 0x0f766e,
        ].map((color) => new THREE.MeshStandardMaterial({
            color,
            roughness: 0.68,
            metalness: 0.06,
        })),
        houseTrimMaterials: [
            0xffffff, 0xf8fafc, 0xfff7ed, 0xfef3c7, 0xe0f2fe,
        ].map((color) => new THREE.MeshStandardMaterial({
            color,
            roughness: 0.7,
            metalness: 0.02,
        })),
        houseDoorMaterial: new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.8 }),
        houseWindowMaterial: new THREE.MeshStandardMaterial({
            color: 0xdff2ff,
            roughness: 0.2,
            metalness: 0.25,
            emissive: 0xbde7ff,
            emissiveIntensity: 0.08,
        }),
    };

    const track = createTrack(scene);
    const buildings = createCity(scene, shared);
    createWires(scene);

    const streetlights = [];
    for (const side of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
            const light = createStreetlight(side, shared);
            light.position.z = 28 - i * 24 - (side === 1 ? 12 : 0);
            scene.add(light);
            streetlights.push(light);
        }
    }

    const gantries = [];
    for (let i = 0; i < 7; i++) {
        const gantry = createGantry(shared);
        gantry.position.z = 20 - i * 24;
        scene.add(gantry);
        gantries.push(gantry);
    }

    // Global lighting.
    const hemi = new THREE.HemisphereLight(0xdff3ff, 0x8b9a7a, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 2.3);
    key.position.set(26, 34, -26);
    key.target.position.set(0, 0, -2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -24;
    key.shadow.camera.right = 24;
    key.shadow.camera.top = 26;
    key.shadow.camera.bottom = -16;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 120;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.025;
    scene.add(key, key.target);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    rim.position.set(-14, 12, 22);
    rim.target.position.set(0, 1, -6);
    scene.add(rim, rim.target);

    const fill = new THREE.DirectionalLight(0xfde68a, 0.35);
    fill.position.set(12, 8, 16);
    scene.add(fill);

    const accentA = new THREE.PointLight(0x7dd3fc, 18, 45, 2);
    accentA.position.set(-8.5, 6.5, -8);
    scene.add(accentA);

    const accentB = new THREE.PointLight(0xfda4af, 14, 40, 2);
    accentB.position.set(8.5, 5, -24);
    scene.add(accentB);

    const world = {
        time: 0,
        update(dt, speed) {
            world.time += dt;
            const d = dt * speed;

            for (let i = 0; i < track.sleeperCount; i++) {
                track.sleeperZs[i] += d;
                if (track.sleeperZs[i] > 26) {
                    track.sleeperZs[i] -= track.sleeperCount * track.sleeperSpacing;
                }
            }
            if (speed > 0.02) track.syncSleepers();

            for (const light of streetlights) {
                light.position.z += d * 0.94;
                if (light.position.z > 32) light.position.z -= 168;
            }

            for (const gantry of gantries) {
                gantry.position.z += d;
                if (gantry.position.z > 32) gantry.position.z -= 168;
            }

            for (const building of buildings) {
                building.position.z += d * building.userData.parallax;
                if (building.position.z > 38) {
                    building.position.z -= 235;
                    building.position.x = building.userData.side * (13 + Math.random() * 12);
                }
            }

            accentA.intensity = 16 + Math.sin(world.time * 1.2) * 2;
            accentB.intensity = 12 + Math.sin(world.time * 1.1 + 1.4) * 1.5;
        },
    };

    return world;
}

export function createPlayerShadow(glowMap) {
    return createBlobShadow(glowMap, 2.6, 4.2, 0.34);
}
