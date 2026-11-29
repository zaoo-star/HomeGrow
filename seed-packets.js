const seedPackets = (() => {
    const artwork = new Map();
    const viewer = objectViewer.create();

    function seededRandom(id) {
        let seed = 2166136261;
        for (const letter of id) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
        return () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }

    function cover(strain, reverse = false) {
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 660;
        const ink = canvas.getContext('2d');
        const light = strain.accent;
        const random = seededRandom(strain.id);
        const ground = ink.createLinearGradient(20, 0, 455, 660);
        ground.addColorStop(0, '#202924');
        ground.addColorStop(.7, '#141b1a');
        ground.addColorStop(1, '#0a1112');
        ink.fillStyle = ground;
        ink.fillRect(0, 0, 480, 660);
        const wash = ink.createRadialGradient(241, 245, 15, 241, 245, 327);
        wash.addColorStop(0, light + '51');
        wash.addColorStop(1, light + '00');
        ink.fillStyle = wash;
        ink.fillRect(0, 0, 480, 660);

        // Crimping and foil creases catch highlights at the closed edges.
        ink.strokeStyle = '#f0f5e72d';
        ink.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
            for (const y of [17 + i * 3.1, 625 + i * 3.1]) {
                ink.beginPath();
                ink.moveTo(12, y);
                ink.lineTo(468, y);
                ink.stroke();
            }
        }
        ink.strokeStyle = light + 'a8';
        ink.strokeRect(33, 48, 414, 558);
        ink.font = '700 24px sans-serif';
        ink.fillStyle = '#ecf0df';
        ink.textAlign = 'center';
        ink.fillText('H O M E G R O W', 240, 94);

        if (reverse) {
            ink.textAlign = 'left';
            ink.fillStyle = light;
            ink.font = '700 28px sans-serif';
            ink.fillText(strain.catLabel, 63, 169, 354);
            ink.fillStyle = '#e9ece8';
            ink.font = '25px sans-serif';
            const lines = [strain.name, strain.genetics, 'THC  ' + strain.thc + ' %',
                'Cyklus  ~' + strain.cycleHours.toLocaleString('cs-CZ') + ' h', 'Výška  ~' + strain.baseHeightCm + ' cm'];
            lines.forEach((line, i) => ink.fillText(line, 63, 217 + i * 42, 354));
            ink.fillStyle = light;
            for (let x = 65; x < 244; x += 6) {
                ink.fillRect(x, 502, 1 + random() * 3.5, 44);
            }
            ink.fillStyle = '#e9ece8';
            ink.font = '17px monospace';
            ink.fillText(strain.id.toUpperCase(), 64, 571, 352);
            return canvas;
        }

        // Each variety has a stable specimen-inspired rosette and its own palette.
        ink.save();
        ink.translate(240, 279);
        ink.strokeStyle = light;
        ink.shadowColor = light + '67';
        ink.shadowBlur = 14;
        const petals = 6 + Math.floor(random() * 5);
        const length = 89 + random() * 38;
        const width = 25 + random() * 15;
        const twist = random() * .44;
        for (let ring = 0; ring < 2; ring++) {
            for (let i = 0; i < petals; i++) {
                ink.save();
                ink.rotate((i + ring * .5) / petals * Math.PI * 2 + twist);
                ink.lineWidth = ring ? 1.25 : 2;
                ink.globalAlpha = ring ? .52 : .91;
                const top = length * (ring ? .73 : 1);
                ink.beginPath();
                ink.moveTo(0, -7);
                ink.bezierCurveTo(-width, -24, -width * .90, -top * .75, 0, -top);
                ink.bezierCurveTo(width * .90, -top * .75, width, -24, 0, -7);
                ink.stroke();
                ink.restore();
            }
        }
        ink.shadowBlur = 0;
        ink.globalAlpha = .46;
        ink.setLineDash([2, 9]);
        ink.beginPath();
        ink.arc(0, 0, 146, 0, Math.PI * 2);
        ink.stroke();
        ink.restore();

        ink.fillStyle = '#f7f8ed';
        ink.font = '700 45px Georgia, serif';
        const words = strain.name.split(' ');
        const lineBreak = words.length > 2 ? words.length - 1 : words.length;
        ink.fillText(words.slice(0, lineBreak).join(' '), 240, 469, 362);
        if (lineBreak < words.length) ink.fillText(words.slice(lineBreak).join(' '), 240, 515, 362);
        ink.fillStyle = light;
        ink.font = '700 18px sans-serif';
        ink.fillText(strain.catLabel.toUpperCase(), 240, 568, 351);
        return canvas;
    }

    function art(strain) {
        if (!artwork.has(strain.id)) {
            const front = cover(strain);
            artwork.set(strain.id, { front, thumbnail: front.toDataURL('image/webp', .84) });
        }
        return artwork.get(strain.id);
    }

    function packetMesh(THREE, front, back) {
        const shape = new THREE.PlaneGeometry(2.04, 2.8, 20, 24);
        const positions = shape.attributes.position;
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const u = x / 1.02;
            const v = y / 1.4;
            const bulge = Math.max(0, 1 - u * u) * Math.max(0, 1 - Math.abs(v) ** 5);
            const crease = Math.sin(v * 14 + u * 4) * .008 * (1 - u * u);
            positions.setXYZ(i, x * (1 - .04 * Math.abs(v)), y, .018 + bulge * .135 + crease * bulge);
        }
        shape.computeVertexNormals();
        const reverseShape = shape.clone();
        reverseShape.rotateY(Math.PI);

        function foil(canvas) {
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = 4;
            return new THREE.MeshPhysicalMaterial({
                map: texture, metalness: .18, roughness: .43,
                clearcoat: .57, clearcoatRoughness: .35
            });
        }

        const packet = new THREE.Group();
        packet.add(new THREE.Mesh(shape, foil(front)), new THREE.Mesh(reverseShape, foil(back)));
        const seal = new THREE.MeshStandardMaterial({ color: 0x39443e, roughness: .65, metalness: .25 });
        for (const x of [-.99, .99]) {
            const side = new THREE.Mesh(new THREE.BoxGeometry(.035, 2.8, .041), seal);
            side.rotation.z = Math.sign(x) * .005;
            side.position.x = x;
            packet.add(side);
        }
        for (const y of [-1.398, 1.398]) {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(1.99, .019, .055), seal);
            strip.position.y = y;
            packet.add(strip);
        }
        return packet;
    }

    function open(viewport, strain) {
        viewport.querySelector('img').src = art(strain).thumbnail;
        viewer.open(viewport, THREE => packetMesh(THREE, art(strain).front, cover(strain, true)),
            strain.accent, [-.11, -.52, -.10]);
    }

    return {
        front: strain => art(strain).front,
        thumbnail: strain => art(strain).thumbnail,
        open,
        close: viewer.close
    };
})();
