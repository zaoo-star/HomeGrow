let tentFocus = null;
let playback;
let stopDrawing;
const storyDialog = document.getElementById('story-dialog');
const storyBody = document.getElementById('story-content');
const styles = ['Lesní', 'Jantarová', 'Švestková'];

function collection() {
    return state.collection ??= { origins: {}, wraps: {}, purchased: {}, customers: {}, cabinet: false };
}

function originOf(item) {
    const data = collection();
    if (data.origins[item.originId]) return data.origins[item.originId];
    const id = crypto.randomUUID();
    item.originId = id;
    return data.origins[id] = { id, strainId: item.strainId, name: getStrain(item.strainId).name,
        tent: activeTentIdx() + 1, slot: state.pots.indexOf(item) + 1, started: growSystems().hours, style: 0,
        frames: [], sales: [], cost: 0, cure: item.cureLevel || 0, weight: item.grams || 0 };
}

function snapshot(pot) {
    const story = originOf(pot);
    const progress = Math.floor(pot.progress);
    const training = {...pot.training};
    const key = [Math.floor(progress / 10), !!pot.isFlowering, Object.keys(training).join('.')].join('/');
    if (story.frames.at(-1)?.key === key) return;
    story.frames.push({ key, progress, flowering: !!pot.isFlowering, training, hour: growSystems().hours, height: pot.heightCm });
}

function rememberSale(jar, buyer, grams, amount) {
    const story = originOf(jar);
    story.sales.push({buyer, grams, amount});
    collection().customers[buyer] = { id: story.id, strainId: story.strainId };
}

function wholeTent() {
    tentFocus = null;
    renderGrowTab();
}

function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
}

function storyAction(label, act) {
    const btn = node('button', label, 'story-button');
    btn.type = 'button';
    btn.onclick = act;
    return btn;
}

function confirmedStoryAction(label, act, message = label) {
    const button = storyAction(label, act);
    button.dataset.confirm = message;
    return button;
}

function stopStory() {
    clearInterval(playback);
    playback = undefined;
    stopDrawing?.();
    stopDrawing = undefined;
    seedPackets.close();
}
storyDialog.addEventListener('close', () => { if (!storyDialog.open) stopStory(); });

function storyPage(title) {
    stopStory();
    storyBody.replaceChildren(node('h2', title));
    if (!storyDialog.open) storyDialog.showModal();
}

function inspectOwnedPacket(id) {
    if (!state.seeds[id]) return;
    const strain = getStrain(id);
    storyPage(strain.name);
    const view = node('div', null, 'seed-detail-viewport');
    const img = node('img');
    img.alt = strain.name;
    const canvas = node('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Otáčej sáčkem tažením nebo šipkami');
    const flip = storyAction('Otočit sáček', () => {});
    flip.dataset.packetFlip = '';
    const controls = node('div', null, 'seed-preview-controls');
    controls.append(flip);
    view.append(img, canvas, controls);
    const count = state.seeds[id];
    storyBody.append(view, node('p', strain.catLabel + ' · ' + strain.cycleHours + ' h · ' + count + ' ks v zásobě'));
    seedPackets.open(view, strain);
    const tear = storyAction('Roztrhnout a vysypat', () => {
        tear.remove();
        view.classList.add('packet-opened');
        const tray = node('div', null, 'seed-tray');
        for (let i = 0; i < Math.min(8, count); i++) {
            const seed = confirmedStoryAction('', () => plantSeed(id), 'Zasadit ' + strain.name + ' · substrát ' + formatMoney(supplyPrice('substrate')));
            seed.className = 'loose-seed';
            seed.setAttribute('aria-label', 'Zasadit semínko ' + (i + 1));
            seed.style.animationDelay = i * 45 + 'ms';
            tray.append(seed);
        }
        storyBody.append(node('p', 'Vyber semínko pro květináč č. ' + (plantingSlot + 1) + ' · substrát ' + formatMoney(supplyPrice('substrate'))), tray);
    });
    storyBody.append(tear);
}

function openPotReplay() {
    const pot = state.pots[state.selectedPot];
    if (!pot?.strainId) return;
    snapshot(pot);
    openReplay(originOf(pot));
}

async function openReplay(story) {
    const frames = story.frames.slice();
    if (!frames.length) return;
    storyPage(story.name);
    const stage = node('div', null, 'film-stage');
    const canvas = node('canvas');
    stage.append(canvas);
    const caption = node('p');
    const range = node('input');
    range.type = 'range';
    range.min = 0;
    range.max = frames.length - 1;
    range.value = 0;
    range.setAttribute('aria-label', 'Snímek časosběru');
    let draw;
    function show(index) {
        range.value = index;
        const f = frames[index];
        caption.textContent = (f.flowering ? 'Květ' : f.progress < 18 ? 'Sazenice' : 'Vegetace') + ' · ' + f.progress + ' % · ' + f.height + ' cm · ' + formatHours(Math.max(0, f.hour - story.started));
        draw?.(f);
    }
    function pause() {
        clearInterval(playback);
        playback = undefined;
        play.textContent = 'Přehrát';
    }
    const play = storyAction('Přehrát', () => {
        if (playback) return pause();
        if (+range.value >= frames.length - 1) show(0);
        play.textContent = 'Pozastavit';
        playback = setInterval(() => {
            show(Math.min(frames.length - 1, +range.value + 1));
            if (+range.value >= frames.length - 1) pause();
        }, 700);
    });
    range.oninput = () => { pause(); show(+range.value); };
    play.disabled = frames.length < 2;
    storyBody.append(stage, caption, range, play);
    show(0);
    try {
        const { growthFilm } = await import('./growth-film.js?v=odrudy1');
        if (!stage.isConnected || !storyDialog.open) return;
        const film = growthFilm(canvas, story.slot, story.strainId);
        draw = film.draw;
        stopDrawing = film.close;
        show(+range.value);
    } catch {
        stage.replaceChildren(node('p', 'Záznam růstu podle výšky a fáze'));
        const bar = node('progress');
        bar.max = 100;
        stage.append(bar);
        draw = f => { bar.value = f.progress; };
        show(+range.value);
    }
    if (!play.disabled && stage.isConnected && storyDialog.open) play.click();
}

function batchButton(story) {
    const b = storyAction('Etiketa · ' + story.name, () => openBatch(story));
    b.dataset.label = story.style;
    return b;
}

function openBatch(story) {
    storyPage('List šarže');
    const title = node('input');
    title.value = story.name;
    title.maxLength = 48;
    title.setAttribute('aria-label', 'Název šarže');
    const label = node('select');
    label.setAttribute('aria-label', 'Barva etikety');
    styles.forEach((s, i) => label.add(new Option(s, i)));
    label.value = story.style;
    const revenue = story.sales.reduce((sum, sale) => sum + sale.amount, 0);
    storyBody.append(node('p', getStrain(story.strainId).name + (story.slot ? (story.tent ? ' · stan ' + story.tent : '') + ' · květináč č. ' + story.slot : ' · původní zásoba')),
        title, label, confirmedStoryAction('Uložit etiketu', () => {
            story.name = title.value.trim() || getStrain(story.strainId).name;
            story.style = Number(label.value);
            saveGame(); renderAll(); storyDialog.close();
        }), node('p', (story.weight || 0) + ' g · ' + (CURE_LABELS[story.cure] || 'Čerstvá sklizeň') + (story.trim ? ' · ' + (story.trim === 'careful' ? 'pečlivý trim' : 'rychlý trim') : '')),
        node('p', 'Evidované náklady ' + formatMoney(story.cost) + ' · tržby ' + formatMoney(revenue) + ' · výsledek ' + formatMoney(revenue - story.cost)));
    if (story.frames.length) storyBody.append(storyAction('Přehrát růst', () => openReplay(story)));
    for (const sale of story.sales) storyBody.append(node('p', (BUYERS_DATA.find(b => b.id === sale.buyer)?.name || 'Odběratel') + ' · ' + sale.grams + (sale.product === 'rosin' ? ' g rosinu · ' : ' g · ') + formatMoney(sale.amount)));
}

function bestHarvest() {
    return Object.values(collection().origins).filter(s => s.weight).sort((a,b) => b.weight-a.weight)[0];
}

const cabinetViewer = objectViewer.create();

function renderCollection() {
    const c = collection();
    const box = document.getElementById('club-collection');
    const origins = Object.values(c.origins).filter(s => s.harvest != null || s.weight);
    const jars = state.curedJars.filter(j => j.grams > 0).slice(-4).map(j => {
        const s = originOf(j);
        return {name:s.name, style:s.style, grams:j.grams};
    });
    const signature = JSON.stringify([c.cabinet, jars, c.wraps, origins.map(s => [s.id,s.name,s.style,s.weight]), state.cash >= 450]);
    if (box.dataset.version === signature) return;
    box.dataset.version = signature;
    cabinetViewer.close();
    box.replaceChildren(node('h3', c.cabinet ? 'Moje vitrína' : 'Klubová police'));
    if (c.cabinet) {
        const view = node('div', null, 'seed-detail-viewport showcase-view');
        const canvas = node('canvas');
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', 'Moje 3D vitrína. Otáčej tažením nebo šipkami.');
        const reset = storyAction('Výchozí pohled', () => {});
        reset.dataset.previewReset = '';
        view.append(canvas, node('span', '', 'object-preview-fallback'), reset);
        box.append(view);
        const config = {kind:'cabinet', accent:'#a5dc7b', wraps:Object.keys(c.wraps).slice(-5), jars, record:bestHarvest()};
        cabinetViewer.open(view, async () => (await import('./studio-objects.js?v=odrudy1')).buildObjectModel(config),config.accent,[.06,-.25,0]);
    } else {
        const buy = confirmedStoryAction('Pořídit osvětlenou vitrínu · 450 Kč', () => {
            if (c.cabinet || state.cash < 450) return;
            state.cash -= 450; c.cabinet = true; saveGame(); renderAll();
        });
        buy.disabled = state.cash < 450;
        box.append(buy);
    }
    const shelf = node('div', null, 'wrapper-shelf');
    for (const [id, count] of Object.entries(c.wraps)) {
        const s = getStrain(id);
        const img = node('img');
        img.src = seedPackets.thumbnail(s);
        img.alt = s.name;
        const piece = node('figure');
        piece.append(img, node('figcaption', s.name + ' ×' + count));
        shelf.append(piece);
    }
    if (shelf.childElementCount) box.append(shelf);
    const record = bestHarvest();
    if (record) box.append(node('p','Rekord · ' + record.name + ' · ' + record.weight + ' g'));
    for (const story of origins.slice().reverse()) box.append(batchButton(story));
}
