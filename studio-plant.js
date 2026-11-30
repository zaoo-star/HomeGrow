import * as THREE from './vendor/three.module.min.js';

const axisY = new THREE.Vector3(0, 1, 0);
const stemGeometry = new THREE.CylinderGeometry(.71, 1, 1, 7);
const floretGeometry = new THREE.IcosahedronGeometry(1, 1);
const floretPositions = floretGeometry.attributes.position;
for (let i = 0; i < floretPositions.count; i++) {
    const x = floretPositions.getX(i);
    const y = floretPositions.getY(i);
    const z = floretPositions.getZ(i);
    const ripple = 1 + Math.sin(x * 23 + z * 18) * Math.cos(y * 20 - z * 22) * .22;
    floretPositions.setXYZ(i, x * ripple, y * ripple, z * ripple);
}
floretGeometry.computeVertexNormals();
const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x627c37, roughness: .82 });
const leafMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, roughness: .73,
    emissive: 0x182910, emissiveIntensity: .13
});
const floretMaterial = new THREE.MeshStandardMaterial({ roughness: .92 });

// Art direction for the seed catalogue. Ratios are relative to the base mesh.
function profile(height, spread, bladeWidth, bloomWidth, bloomTint) {
    return {height, spread, bladeWidth, bloomWidth, bloomTint};
}

const varieties = {
    auto_nl: profile(.88, 1.04, 1.18, 1.04, '#77995e'),
    auto_blueberry: profile(.80, 1.12, 1.32, 1.24, '#805389'),
    auto_amnesia: profile(1.08, .89, .69, .80, '#acb46e'),
    auto_gorilla: profile(.94, 1.14, 1.07, 1.18, '#a8b18a'),
    fem_ww: profile(1.00, .98, 1.02, 1.15, '#c1c4ad'),
    fem_skunk: profile(.95, 1.19, 1.12, 1.03, '#989943'),
    fem_amnesia: profile(1.17, .84, .62, .74, '#b5a567'),
    fem_black_dom: profile(.78, 1.16, 1.39, 1.31, '#654e68'),
    fast_ak47: profile(1.06, .99, .88, .95, '#a48958'),
    fast_kush_mints: profile(.87, 1.11, 1.24, 1.12, '#87ae92'),
    fast_white_fire: profile(1.07, .94, .88, 1.21, '#bdbea0'),
    cali_sherbet: profile(.91, 1.13, 1.09, 1.16, '#b78281'),
    cali_gelato: profile(.89, 1.03, 1.16, 1.22, '#886995'),
    f1_godfather: profile(1.02, 1.08, 1.30, 1.30, '#727852'),
    f1_biscotti: profile(.96, .97, .96, 1.27, '#995e71')
};
const neutral = profile(1, 1, 1, 1, '#8a995e');

function randomSequence(seed) {
    let value = seed;
    return () => {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

function buildLeaflet() {
    const lengthSteps = 36;
    const widthSteps = 10;
    const vertices = [];
    const colors = [];
    const indices = [];
    const color = new THREE.Color();
    for (let row = 0; row <= lengthSteps; row++) {
        const t = row / lengthSteps;
        const profile = Math.pow(Math.sin(Math.PI * t), .9) * (1.27 - t * .58);
        const tooth = [1, .83, .91][row % 3];
        for (let col = 0; col <= widthSteps; col++) {
            const u = 2 * col / widthSteps - 1;
            const edge = Math.abs(u);
            const width = Math.max(.004, profile * tooth * .139);
            const height = Math.sin(Math.PI * t) * .15 - t * t * .074
                - edge * profile * .052 + Math.cos(t * 29) * edge * .009;
            vertices.push(u * width, height, t + edge * profile * .022);
            const diagonalVein = Math.pow(Math.max(0, Math.cos((t - edge * .069) * 67)), 12);
            const vein = col === widthSteps / 2 ? .31 : diagonalVein * .20;
            color.setRGB(.34 + t * .17 + vein, .57 + t * .19 + vein, .23 + t * .10 + vein * .65);
            if (edge > .9) color.multiplyScalar(.79);
            colors.push(color.r, color.g, color.b);
            if (row === 0 || col === 0) continue;
            const right = row * (widthSteps + 1) + col;
            const previousRight = right - widthSteps - 1;
            indices.push(right - 1, right, previousRight, right - 1, previousRight, previousRight - 1);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

const leafletGeometry = buildLeaflet();

function stemBetween(parent, start, end, width) {
    const axis = end.clone().sub(start);
    const stem = new THREE.Mesh(stemGeometry, stemMaterial);
    stem.position.copy(start).lerp(end, .5);
    stem.scale.set(width, axis.length(), width);
    stem.quaternion.setFromUnitVectors(axisY, axis.normalize());
    stem.castShadow = true;
    parent.add(stem);
}

function point(angle, radius, y) {
    return new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
}

function addFan(leaflets, origin, heading, length, leafCount, random, bladeWidth) {
    const outer = (leafCount - 1) / 2;
    for (let i = -outer; i <= outer; i++) {
        const offset = Math.abs(i);
        const size = length * (1 - offset * .165) * (.91 + random() * .17);
        const leaf = new THREE.Object3D();
        leaf.position.copy(origin);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.set(-.12 + offset * .12 + random() * .22, heading + i * .41, i * -.08);
        leaf.scale.set(size * bladeWidth * (.93 + random() * .13), size, size);
        leaf.updateMatrix();
        leaflets.push({
            matrix: leaf.matrix,
            hue: new THREE.Color().setHSL(.236 + random() * .060, .60 + random() * .13,
                .29 + random() * .12, THREE.SRGBColorSpace)
        });
    }
}

function addLeaves(parent, leaves) {
    const canopy = new THREE.InstancedMesh(leafletGeometry, leafMaterial, leaves.length);
    leaves.forEach(({ matrix, hue }, index) => {
        canopy.setMatrixAt(index, matrix);
        canopy.setColorAt(index, hue);
    });
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    parent.add(canopy);
}

const pistilMaterial = new THREE.LineBasicMaterial({vertexColors:true});

function makeFlowers(tips, random, variety) {
    const count = 56;
    const cluster = new THREE.Group();
    const threads = [];
    const threadColors = [];
    const flowers = new THREE.InstancedMesh(floretGeometry, floretMaterial, tips.length * count);
    const piece = new THREE.Object3D();
    const tint = new THREE.Color(variety.bloomTint);
    const colors = ['#67833f', '#8e9b63', '#739250', '#b2b891', '#697a45', '#859b66'].map((color, i) => new THREE.Color(color).lerp(tint, i % 3 ? .80 : .22));
    let index = 0;
    for (const { origin, size } of tips) {
        for (let i = 0; i < count; i++) {
            const angle = i * 2.39996;
            const t = (i + .5) / count;
            const belly = Math.pow(Math.sin(Math.PI * t), .62) * (1.25 - .6 * t);
            const radius = (.012 + .062 * belly) * size * variety.bloomWidth;
            piece.position.copy(origin).add(point(angle, radius, (t * .32 - .065) * size));
            piece.rotation.set(.24 * Math.cos(angle), angle, .3 * Math.sin(angle));
            const scale = (.021 + random() * .013) * size;
            piece.scale.set(scale, scale * (1.3 + random() * .65), scale);
            // A short curved pistil sits on the outward face of each bract.
            const start = piece.position.clone().add(point(angle, scale * .74, scale * .6));
            const bend = start.clone().add(point(angle + .14, scale * .91, scale * .58));
            const tip = bend.clone().add(point(angle + .85, scale * .54, scale * .72));
            for (const v of [start, bend, bend, tip]) threads.push(v.x, v.y, v.z);
            const hair = new THREE.Color(i % 3 === 0 ? 0xe5d1a0 : 0xbc804e);
            for (let k = 0; k < 4; k++) threadColors.push(hair.r,hair.g,hair.b);
            piece.updateMatrix();
            flowers.setMatrixAt(index, piece.matrix);
            flowers.setColorAt(index++, colors[i % colors.length]);
        }
    }
    flowers.castShadow = true;
    flowers.receiveShadow = true;
    cluster.add(flowers);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(threads, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(threadColors, 3));
    cluster.add(new THREE.LineSegments(geometry, pistilMaterial));
    return cluster;
}

const cotyledon = new THREE.SphereGeometry(1, 10, 6);
const seedMaterial = new THREE.MeshStandardMaterial({color:0x93b454, roughness:.68});
export function createSpecimen(seed, strainId) {
    const variety = varieties[strainId] || neutral;
    for (const char of strainId || '') seed = Math.imul(seed, 31) + char.charCodeAt(0);
    const random = randomSequence(seed);
    const model = new THREE.Group();
    const stem = new THREE.Group();
    model.add(stem);
    const tiers = [];
    const flowers = [];
    const tipHeight = 1.63;
    let previous = new THREE.Vector3();
    for (let i = 1; i <= 8; i++) {
        const bend = new THREE.Vector3(Math.sin(i * .62) * .033, i * tipHeight / 8, Math.sin(i * .93) * .024);
        stemBetween(stem, previous, bend, .022 - i * .0016);
        previous = bend;
    }

    for (let i = 0; i < 9; i++) {
        const y = .21 + i * .155;
        const heading = i * 2.39996 + random() * .23;
        const width = .46 * Math.sin((i + 2) / 11 * Math.PI) + .105;
        const tier = new THREE.Group();
        tier.position.set(Math.sin(y * 3) * .027, y, Math.sin(y * 4.5) * .019);
        model.add(tier);
        tiers.push({ tier, y });
        const leaves = [];
        for (let branchIndex = 0; branchIndex < 2; branchIndex++) {
            const angle = heading + branchIndex * (2.55 + random() * 1.12);
            const spread = width * (.74 + random() * .34);
            const elbow = point(angle, spread * .55, .12 + random() * .055);
            const tip = point(angle + .12, spread, .22 + random() * .075);
            stemBetween(tier, new THREE.Vector3(), elbow, .010);
            stemBetween(tier, elbow, tip, .007);
            addFan(leaves, elbow, angle + (branchIndex ? -.75 : .75), .20 + width * .25, i < 2 ? 3 : i < 7 ? 7 : 5, random, variety.bladeWidth);
            addFan(leaves, tip, angle - .15, .24 + width * .30, i < 2 ? 3 : i < 7 ? 7 : 5, random, variety.bladeWidth);
            if (i >= 3) flowers.push({ tier, origin: tip, size: .81 + i * .044 });
        }
        if (i >= 2 && i % 2 === 0) {
            const base = point(heading - 1.35, width * .28, .056);
            stemBetween(tier, new THREE.Vector3(), base, .006);
            addFan(leaves, base, heading - 1.35, .21 + width * .16, 5, random, variety.bladeWidth);
        }
        addLeaves(tier, leaves);
    }

    const crown = new THREE.Group();
    model.add(crown);
    const newLeaves = [];
    for (let i = 0; i < 3; i++) addFan(newLeaves, new THREE.Vector3(), i * 2.09, .25, 3, random, variety.bladeWidth);
    addLeaves(crown, newLeaves);

    const seedLeaves = new THREE.Group();
    model.add(seedLeaves);
    for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(cotyledon, seedMaterial);
        leaf.scale.set(.049, .014, .105);
        leaf.position.z = side * .079;
        leaf.rotation.x = side * -.24;
        seedLeaves.add(leaf);
    }

    const heads = flowers.map(({ tier, origin, size: clusterSize }) => {
        const head = new THREE.Group();
        head.position.copy(origin);
        head.add(makeFlowers([{ origin: new THREE.Vector3(), size: clusterSize }], random, variety));
        tier.add(head);
        return head;
    });
    const topFlower = makeFlowers([{ origin: new THREE.Vector3(0, .08, 0), size: 1.62 }], random, variety);
    crown.add(topFlower);

    function update(progress, flowering, training = {}) {
        const growth = THREE.MathUtils.clamp(progress / 100, 0, 1);
        const height = .038 + .972 * Math.pow(growth, .81);
        const spread = .32 + .68 * Math.sqrt(growth);
        model.scale.set(spread * variety.spread * (training.lst ? 1.18 : 1), variety.height * (training.topping ? .83 : 1), spread * variety.spread);
        model.rotation.z = training.lst ? .27 : 0;
        crown.visible = !training.topping;
        seedLeaves.visible = growth < .19;
        seedLeaves.position.y = tipHeight * height * .68;
        stem.scale.y = height;
        crown.position.set(0, tipHeight * height, 0);
        crown.scale.setScalar(.23 + .77 * Math.sqrt(growth));
        for (const [i, { tier, y }] of tiers.entries()) {
            const opened = THREE.MathUtils.smoothstep(growth, i * .068 - .09, i * .068 + .11);
            tier.position.y = y * height;
            tier.visible = opened > .015 && !(training.foliage && i % 4 === 1);
            tier.scale.setScalar(.12 + .94 * opened);
        }
        const flowerSize = .35 + .65 * THREE.MathUtils.smoothstep(growth, .35, .92);
        for (const head of heads) {
            head.visible = flowering;
            head.scale.set(flowerSize, flowerSize * (.48 + .7 * growth), flowerSize);
        }
        topFlower.visible = flowering;
        topFlower.scale.setScalar(flowerSize * 1.12);
    }

    update(100, false);
    function dispose() {
        model.traverse(part => {
            if (part.isInstancedMesh) part.dispose();
            if (part.isLineSegments) part.geometry.dispose();
        });
        model.removeFromParent();
    }
    return { model, update, dispose };
}
