import * as THREE from './vendor/three.module.min.js';

const axisY = new THREE.Vector3(0, 1, 0);
const stemGeometry = new THREE.CylinderGeometry(.71, 1, 1, 7);
const floretGeometry = new THREE.IcosahedronGeometry(1, 2);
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

function addFan(leaflets, origin, heading, length, leafCount, random) {
    const outer = (leafCount - 1) / 2;
    for (let i = -outer; i <= outer; i++) {
        const offset = Math.abs(i);
        const size = length * (1 - offset * .21) * (.91 + random() * .17);
        const leaf = new THREE.Object3D();
        leaf.position.copy(origin);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.set(-.12 + offset * .12 + random() * .22, heading + i * .48, i * -.08);
        leaf.scale.set(size * (.93 + random() * .13), size, size);
        leaf.updateMatrix();
        leaflets.push({
            matrix: leaf.matrix,
            hue: new THREE.Color().setHSL(.236 + random() * .060, .60 + random() * .13,
                .36 + random() * .10, THREE.SRGBColorSpace)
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

function makeFlowers(tips, random) {
    const count = 26;
    const flowers = new THREE.InstancedMesh(floretGeometry, floretMaterial, tips.length * count);
    const piece = new THREE.Object3D();
    const colors = ['#405c28', '#587137', '#718447', '#95a163', '#8e683d'];
    let index = 0;
    for (const { origin, size } of tips) {
        for (let i = 0; i < count; i++) {
            const angle = i * 2.39996;
            const radius = (i ? .012 + random() * .043 * Math.sin((i + 2) * .112) : 0) * size;
            piece.position.copy(origin).add(point(angle, radius, (i * .006 - .04) * size));
            piece.rotation.set(random() * 1.6, angle, random() * .9);
            const scale = (.013 + random() * .018) * size;
            piece.scale.set(scale, scale * 1.48, scale);
            piece.updateMatrix();
            flowers.setMatrixAt(index, piece.matrix);
            flowers.setColorAt(index++, new THREE.Color(colors[i % colors.length]));
        }
    }
    flowers.castShadow = true;
    flowers.receiveShadow = true;
    return flowers;
}

export function createSpecimen(seed) {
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
            addFan(leaves, elbow, angle + (branchIndex ? -.75 : .75), .20 + width * .25, i < 2 ? 3 : 5, random);
            addFan(leaves, tip, angle - .15, .24 + width * .30, i < 2 ? 3 : 5, random);
            if (i >= 3) flowers.push({ tier, origin: tip, size: .81 + i * .044 });
        }
        if (i >= 2 && i % 2 === 0) {
            const base = point(heading - 1.35, width * .28, .056);
            stemBetween(tier, new THREE.Vector3(), base, .006);
            addFan(leaves, base, heading - 1.35, .21 + width * .16, 5, random);
        }
        addLeaves(tier, leaves);
    }

    const crown = new THREE.Group();
    model.add(crown);
    const newLeaves = [];
    for (let i = 0; i < 3; i++) addFan(newLeaves, new THREE.Vector3(), i * 2.09, .25, 3, random);
    addLeaves(crown, newLeaves);

    const heads = flowers.map(({ tier, origin, size: clusterSize }) => {
        const head = new THREE.Group();
        head.position.copy(origin);
        head.add(makeFlowers([{ origin: new THREE.Vector3(), size: clusterSize }], random));
        tier.add(head);
        return head;
    });
    const topFlower = makeFlowers([{ origin: new THREE.Vector3(0, .08, 0), size: 1.62 }], random);
    crown.add(topFlower);

    function update(progress, flowering, training = {}) {
        const growth = THREE.MathUtils.clamp(progress / 100, 0, 1);
        const height = .15 + .86 * Math.pow(growth, .81);
        const spread = .37 + .63 * Math.sqrt(growth);
        model.scale.set(spread * (training.lst ? 1.18 : 1), training.topping ? .83 : 1, spread);
        model.rotation.z = training.lst ? .27 : 0;
        crown.visible = !training.topping;
        stem.scale.y = height;
        crown.position.set(0, tipHeight * height, 0);
        crown.scale.setScalar(.52 + .48 * growth);
        for (const [i, { tier, y }] of tiers.entries()) {
            const opened = THREE.MathUtils.smoothstep(growth, i * .068 - .09, i * .068 + .11);
            tier.position.y = y * height;
            tier.visible = opened > .015 && !(training.foliage && i % 4 === 1);
            tier.scale.setScalar(.12 + .94 * opened);
        }
        const flowerSize = .35 + .65 * THREE.MathUtils.smoothstep(growth, .35, .92);
        for (const head of heads) {
            head.visible = flowering;
            head.scale.setScalar(flowerSize);
        }
        topFlower.visible = flowering;
        topFlower.scale.setScalar(flowerSize);
    }

    update(100, false);
    return { model, update };
}
