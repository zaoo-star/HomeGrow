// Stav rozšíření je součástí uložené hry. Starší pozice ho získají při prvním použití.
function growSystems() {
    return state.growSystems ??= { hours: 0, radar: 0, nextEvent: 20, records: [], harvests: 0 };
}

function airVpd(temp = state.temp, humidity = state.humidity) {
    return .6108 * Math.exp(17.27 * temp / (temp + 237.3)) * (1 - humidity / 100);
}

function climateBand(pot) {
    if (pot?.isFlowering) return [1.02, 1.62];
    if (pot?.progress < 18) return [.65, 1.15];
    return [.86, 1.48];
}

function climateMultiplier(pot) {
    const [low, high] = climateBand(pot);
    const pressure = airVpd();
    const deviation = Math.max(0, low - pressure, pressure - high);
    return Math.max(.45, 1 - deviation * .72);
}

const TRAINING = {
    lst: { label: 'LST', hours: 1.5, bonus: .07, impact: 2, min: 12, max: 55 },
    topping: { label: 'Topping', hours: 3, bonus: .12, impact: 5, min: 18, max: 40 },
    foliage: { label: 'Defoliace', hours: 2, bonus: .05, impact: 3, min: 38, max: 78 }
};

function trainingAvailable(pot, key) {
    const method = TRAINING[key];
    return method && pot?.strainId && pot.progress >= method.min && pot.progress < method.max
        && !pot.training?.[key] && (pot.recoverUntil || 0) <= growSystems().hours;
}

function explainTraining(key) {
    const index = state.selectedPot;
    const pot = state.pots[index];
    if (!pot?.strainId) return;
    const method = TRAINING[key];
    const descriptions = {
        lst: ['LST · ohnutí větví', 'Ve stanu se rostlina nakloní a koruna se rozšíří.'],
        topping: ['Topping · zaštípnutí vrcholu', 'Rostlina přijde o hlavní vrchol a bude mít nižší korunu.'],
        foliage: ['Defoliace · odstranění listů', 'Část listů zmizí a koruna rostliny prořídne.']
    };
    const [title, description] = descriptions[key];
    storyPage(title);
    const reason = node('p');
    const confirm = storyAction('Potvrdit trénink', () => {
        if (state.selectedPot !== index || state.pots[index] !== pot || !trainingAvailable(pot, key)) {
            refresh();
            return;
        }
        storyDialog.close();
        trainPlant(key);
    });
    function refresh() {
        confirm.disabled = state.selectedPot !== index || state.pots[index] !== pot || !trainingAvailable(pot, key);
        reason.textContent = pot.training?.[key] ? 'Tuto metodu už má rostlina za sebou.'
            : pot.progress < method.min || pot.progress >= method.max ? 'Metoda je dostupná při růstu od ' + method.min + ' % do méně než ' + method.max + ' %.'
            : pot.recoverUntil > growSystems().hours ? 'Rostlina ještě regeneruje.'
            : 'Tuto metodu můžeš na rostlinu použít jednou.';
    }
    refresh();
    storyBody.append(node('p', getStrain(pot.strainId).name + ' · květináč č. ' + (index + 1)),
        node('p', description), node('p', 'Bonus k výnosu +' + Math.round(method.bonus * 100) + ' % · zdraví −' + method.impact + ' bodů · regenerace ' + formatHours(method.hours)),
        reason, confirm, storyAction('Zpět', () => storyDialog.close()));
    const timer = setInterval(refresh, 1000);
    storyDialog.addEventListener('close', () => clearInterval(timer), { once: true });
}

function trainPlant(key) {
    const pot = state.pots[state.selectedPot];
    if (!trainingAvailable(pot, key)) return;
    const method = TRAINING[key];
    (pot.training ??= {})[key] = true;
    snapshot(pot);
    pot.recoverUntil = growSystems().hours + method.hours;
    pot.health = Math.max(Math.min(30,pot.health), pot.health - method.impact);
    showToast(method.label + ' provedeno. Rostlina regeneruje.');
    renderAll();
    saveGame();
}

function canopyBonus(pot) {
    return Object.keys(TRAINING).reduce((sum, key) => sum + (pot.training?.[key] ? TRAINING[key].bonus : 0), 0);
}

function daylight(hour = growSystems().hours) {
    const timer = state.incident?.kind === 'timer';
    const day = (hour + 6) % 24;
    return timer || day >= 6 && day < (state.lightCycle === '18/6' ? 24 : 18);
}

const INCIDENTS = {
    fan: ['Porucha ventilátoru', 'Chlazení a filtrace jsou oslabené.', 38],
    timer: ['Zaseknutý časovač', 'Světlo zůstalo zapnuté a růst je pomalejší.', 29],
    leak: ['Světlo proniká do stanu', 'V noční fázi je růst pomalejší.', 12],
    pot: ['Prasklý květináč', 'Než ho vyměníš, substrát vysychá rychleji.', 24],
    led: ['Použitý LED panel', 'Jednorázová nabídka další úrovně osvětlení se slevou 30 %.', 0]
};

function tickGrowSystems(hours, silent) {
    const sim = growSystems();
    state.nextIncidentHour ??= sim.nextEvent || 20;
    if (state.incident?.kind === 'led' && sim.hours >= state.incident.expires) delete state.incident;
    if (state.incident || sim.hours < state.nextIncidentHour) return;
    state.nextIncidentHour = sim.hours + 20 + Math.random() * 20;
    const garden = state.pots.slice(0, getGear('tent').pots).filter(p => p.strainId);
    const choices = garden.length ? ['fan', 'timer', 'leak', 'pot'] : [];
    const light = state.gear.light || 0;
    const next = GROWSHOP_CATEGORIES.find(item => item.key === 'light').tiers[light + 1];
    if (next) choices.push('led');
    if (!choices.length) return;
    const kind = choices[Math.floor(Math.random() * choices.length)];
    state.incident = { kind, expires: sim.hours + 10 };
    if (kind === 'led') Object.assign(state.incident, { level: light + 1, cost: Math.round(next.cost * .7) });
    if (!silent) showToast(INCIDENTS[kind][0] + ' · podrobnosti v Pěstírně.');
}

function resolveGrowIncident() {
    const sim = growSystems();
    const incident = state.incident;
    if (!incident) return;
    if (incident.kind === 'led' && (state.gear.light || 0) + 1 !== incident.level) {
        delete state.incident;
        renderAll();
        saveGame();
        return;
    }
    const cost = incident.kind === 'led' ? incident.cost : INCIDENTS[incident.kind][2];
    if (state.cash < cost) {
        showToast('Na tuto akci nestačí hotovost.');
        return;
    }
    state.cash -= cost;
    recordOperatingCost('service', cost);
    if (incident.kind === 'led') state.gear.light = incident.level;
    showToast(incident.kind === 'led' ? 'Použitý LED panel je zapojený.' : 'Technika je zase v provozu.');
    delete state.incident;
    renderAll();
    saveGame();
}

function tickRadar(hours, silent) {
    const sim = growSystems();
    const pressure = state.odor >= 55 ? (state.odor - 50) * .58 : -12;
    sim.radar = Math.max(0, sim.radar + pressure * hours);
    sim.radar = Math.min(100, sim.radar);
    if (sim.radar < 100 || sim.hours < (sim.radarCooldown || 0)) return;
    sim.radar = 25;
    sim.radarCooldown = sim.hours + 24;
    const fine = Math.min(state.cash, 90);
    state.cash -= fine;
    recordOperatingCost('service', fine);
    state.reputation = Math.max(0, state.reputation - 2);
    if (!silent) showToast('Stížnost souseda · ' + formatMoney(fine) + ' a −2 reputace.');
}

function batchDryWeight(batch, trim) {
    return Math.max(1, Math.round(batch.wetGrams * (trim === 'careful' ? .225 : .25)));
}

function chooseTrim(id, style) {
    const net = state.dryingNets.find(batch => String(batch.id) === String(id));
    if (!net || net.progress < 100 || !['quick', 'careful'].includes(style)) return;
    net.trim = style;
    renderDryTab();
    saveGame();
}

const FRUIT_IDS = new Set(['auto_blueberry','auto_amnesia','fem_amnesia','cali_sherbet','cali_gelato']);
const ORDER_REQUIREMENTS = {
    fruit: 'Ovocný profil',
    strong: 'Síla alespoň 22 %',
    bulk: 'Větší odběr za nižší cenu',
    quality: 'Kvalita alespoň 85 % a stupeň Vyzrálé'
};

function orderPreference(buyer) {
    return ({ kuba: 'bulk', mara: 'quality', tereza: 'fruit', ondrej: 'strong', viktor: 'quality' })[buyer.id];
}

function strainFitsPreference(strain, preference) {
    if (preference === 'fruit') return FRUIT_IDS.has(strain.id);
    if (preference === 'strong') return strain.thc >= 22;
    return true;
}

function orderAllocation(order) {
    if (!strainFitsPreference(getStrain(order.strainId), order.preference)) return null;
    let remaining = order.grams;
    const parts = [];
    for (const jar of state.curedJars) {
        if (jar.strainId !== order.strainId || jar.grams <= 0 || (order.repeatId && jar.originId !== order.repeatId)) continue;
        if (order.preference === 'quality' && (jar.quality < 85 || jar.cureLevel < 2)) continue;
        const grams = Math.min(remaining, jar.grams);
        parts.push({jar, grams, value: order.offer * grams / order.grams * jarPriceMultiplier(jar)});
        remaining -= grams;
        if (!remaining) return {parts, payout: Math.round(parts.reduce((sum, part) => sum + part.value, 0))};
    }
    return null;
}

function jarPriceMultiplier(jar) {
    const quality = jar.trim ? .72 + .28 * Math.min(100, Math.max(0, jar.quality)) / 100 : 1;
    return (CURE_MULTS[jar.cureLevel] || 1) * (jar.flushed ? 1.2 : 1) * quality;
}

function recordHarvest(net, jar) {
    const sim = growSystems();
    sim.harvests++;
    sim.records.push({ strainId: net.strainId, grams: jar.grams, quality: jar.quality, trim: jar.trim });
    if (sim.records.length > 12) {
        const latest = sim.records.at(-1);
        const biggest = sim.records.reduce((best, record) => record.grams > best.grams ? record : best);
        const finest = sim.records.reduce((best, record) => record.quality > best.quality ? record : best);
        sim.records = [...new Set([biggest, finest, ...sim.records.slice(-9), latest])];
    }
}

function clubMood() {
    return state.reputation >= 50 ? 'bright' : state.reputation >= 20 ? 'warm' : 'quiet';
}

let fanTone;
function updateFanSound(on, failed) {
    const audio = AudioFX.ctx;
    if (!audio || audio.state !== 'running') return;
    const audible = state.audioOn && activeTab === 'grow' && !document.hidden && !failed;
    if (!fanTone && audible) {
        const motor = audio.createOscillator();
        const volume = audio.createGain();
        motor.type = 'triangle';
        volume.gain.value = 0;
        motor.connect(volume);
        volume.connect(audio.destination);
        motor.start();
        fanTone = { motor, volume };
    }
    if (!fanTone) return;
    fanTone.motor.frequency.setTargetAtTime(on ? 92 : 71, audio.currentTime, .18);
    fanTone.volume.gain.setTargetAtTime(audible ? on ? .010 : .006 : 0, audio.currentTime, .12);
}

document.addEventListener('visibilitychange', () => updateFanSound(daylight(), state.incident?.kind === 'fan'));

function refreshGrowSystems() {
    const sim = growSystems();
    const pot = state.pots[state.selectedPot];
    const on = daylight();
    updateFanSound(on, state.incident?.kind === 'fan');
    document.getElementById('app-shell').dataset.lamp = on ? 'on' : 'off';
    const light = document.getElementById('grow-daylight');
    const time = (sim.hours + 6) % 24;
    light.textContent = (on ? 'Světlo' : 'Tma') + ' · ' + String(Math.floor(time)).padStart(2, '0') + ':' + String(Math.floor(time % 1 * 60)).padStart(2, '0');
    if (activeTab === 'grow') {
        const [low, high] = climateBand(pot);
        const vpd = airVpd();
        document.getElementById('vpd-now').textContent = vpd.toLocaleString('cs-CZ', { maximumFractionDigits: 2 }) + ' kPa';
        document.getElementById('vpd-effect').textContent = vpd < low ? 'Příliš vlhko' : vpd > high ? 'Příliš sucho' : 'V herním pásmu';
        document.getElementById('grow-radar').textContent = Math.floor(sim.radar) + ' %';
        document.getElementById('grow-radar-meter').value = sim.radar;
        document.getElementById('training-panel').hidden = !pot?.strainId;
        for (const button of document.querySelectorAll('[data-training]')) {
            const key = button.dataset.training;
            button.dataset.available = String(trainingAvailable(pot, key));
            button.setAttribute('aria-haspopup', 'dialog');
            button.textContent = TRAINING[key].label + (pot?.training?.[key] ? ' ✓' : '');
        }
        const recover = (pot?.recoverUntil || 0) - sim.hours;
        document.getElementById('training-state').textContent = recover > 0
            ? 'Regenerace · ' + formatHours(recover)
            : 'Bonus koruny k výnosu: +' + Math.round(canopyBonus(pot || {}) * 100) + ' %';
        const incident = state.incident;
        const card = document.getElementById('grow-service');
        card.hidden = !incident;
        if (incident) {
            const [title, desc, repair] = INCIDENTS[incident.kind];
            const cost = incident.kind === 'led' ? incident.cost : repair;
            document.getElementById('grow-service-title').textContent = title;
            document.getElementById('grow-service-desc').textContent = desc;
            const button = document.getElementById('grow-service-action');
            button.textContent = (incident.kind === 'led' ? 'Pořídit' : 'Opravit') + ' · ' + formatMoney(cost);
            button.disabled = state.cash < cost;
        }
    }
    if (activeTab === 'biz') {
        document.getElementById('view-biz').dataset.mood = clubMood();
        const best = (key) => sim.records.reduce((current, item) => !current || item[key] > current[key] ? item : current, null);
        const maxWeight = best('grams');
        const maxQuality = best('quality');
        document.getElementById('journal-count').textContent = sim.harvests;
        document.getElementById('journal-weight').textContent = maxWeight ? maxWeight.grams + ' g · ' + getStrain(maxWeight.strainId).name : '—';
        document.getElementById('journal-quality').textContent = maxQuality ? maxQuality.quality + ' % · ' + getStrain(maxQuality.strainId).name : '—';
        const latest = document.getElementById('journal-recent');
        const recent = sim.records.slice(-5);
        const signature = JSON.stringify(recent);
        if (latest.dataset.version !== signature) {
            latest.dataset.version = signature;
            latest.replaceChildren(...recent.reverse().map(record => {
                const item = document.createElement('li');
                item.textContent = getStrain(record.strainId).name + ' · ' + record.grams + ' g · ' + record.quality + ' %';
                return item;
            }));
        }
    }
}
