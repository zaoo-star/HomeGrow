const objectViewer = (() => {
    function makeRenderer(THREE, canvas) {
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.25;
        return renderer;
    }

    function prepareScene(THREE, model, accent, pose) {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
        const object = new THREE.Group();
        const bounds = new THREE.Box3().setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
        model.position.sub(center);
        object.add(model);
        scene.add(object);
        scene.add(new THREE.HemisphereLight(0xf2fffa, 0x9e8773, 2.03));
        const light = new THREE.DirectionalLight(0xfff1df, 2.6);
        light.position.set(-3, 4, 5);
        scene.add(light);
        const rim = new THREE.DirectionalLight(accent, 1.9);
        rim.position.set(3, 2, -4);
        scene.add(rim);

        object.rotation.set(...pose);
        return { scene, camera, object, radius };
    }

    function paint(renderer, view, width, height) {
        const { scene, camera, radius } = view;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = Math.max(1, radius / (.254 * Math.min(1, camera.aspect)));
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
    }

    function mount(THREE, viewport, model, accent, pose) {
        const canvas = viewport.querySelector('canvas');
        const renderer = makeRenderer(THREE, canvas);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        const view = prepareScene(THREE, model, accent, pose);
        const { object } = view;
        let drag;
        let frame = 0;
        const abort = new AbortController();
        const options = { signal: abort.signal };
        const reset = () => object.rotation.set(...pose);

        function draw() {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                const width = viewport.clientWidth;
                const height = viewport.clientHeight;
                if (!width || !height || renderer.getContext().isContextLost()) return;
                paint(renderer, view, width, height);
                viewport.classList.add('has-packet-3d');
            });
        }

        function rotate(dx, dy) {
            object.rotation.y += dx;
            object.rotation.x = THREE.MathUtils.clamp(object.rotation.x + dy, -.84, .84);
            draw();
        }

        canvas.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0) return;
            canvas.setPointerCapture(event.pointerId);
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }, options);
        canvas.addEventListener('pointermove', event => {
            if (drag?.id !== event.pointerId) return;
            rotate((event.clientX - drag.x) * .018, (event.clientY - drag.y) * .009);
            drag.x = event.clientX;
            drag.y = event.clientY;
        }, options);
        canvas.addEventListener('lostpointercapture', () => { drag = undefined; }, options);
        canvas.addEventListener('keydown', event => {
            const keys = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] };
            if (!Object.hasOwn(keys, event.key)) return;
            event.preventDefault();
            rotate(...keys[event.key]);
        }, options);
        viewport.querySelector('[data-packet-flip]')?.addEventListener('click', () => rotate(Math.PI, 0), options);
        viewport.querySelector('[data-preview-reset]')?.addEventListener('click', () => { reset(); draw(); }, options);
        canvas.addEventListener('webglcontextlost', () => viewport.classList.remove('has-packet-3d'), options);
        canvas.addEventListener('webglcontextrestored', draw, options);
        const resize = new ResizeObserver(draw);
        resize.observe(viewport);
        draw();

        return () => {
            abort.abort();
            resize.disconnect();
            cancelAnimationFrame(frame);
            viewport.classList.remove('has-packet-3d');
            renderer.dispose();
            renderer.forceContextLoss();
            canvas.replaceWith(canvas.cloneNode());
        };
    }

    function create() {
        let stop;
        let revision = 0;
        function close() {
            revision++;
            stop?.();
            stop = undefined;
        }

        async function open(viewport, build, accent, pose = [.14, -.55, -.05]) {
            close();
            const current = revision;
            const fallback = viewport.querySelector('.object-preview-fallback');
            if (fallback) fallback.textContent = 'Načítám 3D náhled…';
            try {
                const THREE = await import('./vendor/three.module.min.js');
                if (current !== revision) return;
                const model = await build(THREE);
                if (current !== revision || !viewport.isConnected || viewport.closest('dialog:not([open])')) return;
                stop = mount(THREE, viewport, model, accent, pose);
            } catch {
                if (current !== revision) return;
                viewport.classList.remove('has-packet-3d');
                if (fallback) fallback.textContent = '3D náhled není v prohlížeči dostupný.';
            }
        }
        return { open, close };
    }
    async function renderThumbnails(entries, build) {
        const THREE = await import('./vendor/three.module.min.js');
        const canvas = document.createElement('canvas');
        const renderer = makeRenderer(THREE, canvas);
        try {
            for (const { config, show } of entries) {
                await new Promise(requestAnimationFrame);
                const view = prepareScene(THREE, build(config), config.accent, [.17, -.49, -.07]);
                paint(renderer, view, 200, 128);
                show(canvas.toDataURL('image/webp', .82));
            }
        } finally {
            renderer.dispose();
            renderer.forceContextLoss();
        }
    }

    return { create, renderThumbnails };
})();
