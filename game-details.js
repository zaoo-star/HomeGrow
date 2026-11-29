const itemDialog = document.getElementById('object-detail');
const itemViewer = objectViewer.create();
const gearTheme = {
    tent: ['Prostor a stany', '#9dc58c', '⛺'],
    light: ['Osvětlení', '#f3d28d', '☀'],
    air: ['Vzduch a filtrace', '#9ed9d5', '◌'],
    pot: ['Květináče a substrát', '#e5ada2', '◇'],
    nutrients: ['Výživa', '#d4b9f2', '✦'],
    climate: ['Klima a měření', '#a8c7ef', '◈'],
    harvest: ['Sklizeň a zpracování', '#ddbc8e', '▤']
};
let selectedDetail;
let previousDetail;
let renderedGear;
let observedGearCards = [];
const gearThumbnails = new Map();
const value = (n, digits = 0) => Number(n || 0).toLocaleString('cs-CZ', { maximumFractionDigits: digits });
const percentage = n => `${value(n)} %`;
const grams = n => `${value(n, 1)} g`;
const multiplier = n => `×${value(n, 2)}`;

function gearStats(type, item) {
    switch (type) {
        case 'tent': return [['Květináče', item.pots], ['Limit výšky', `${item.maxHeightCm} cm`], ['Pach', multiplier(item.odorMult)]];
        case 'light': return [['Příkon', `${item.watts} W`], ['Rychlost růstu', multiplier(item.speedMult)],
            ['Výnos', multiplier(item.yieldMult)], ['Teplota', `+${value(item.heatAdd, 1)} °C`]];
        case 'air': return [['Příkon', `${item.watts} W`], ['Filtrace pachu', percentage(item.odorRed * 100)],
            ['Chlazení', `−${value(item.coolPower, 1)} °C`], ['Vlhkost', `−${item.humDrop} p. b.`]];
        case 'pot': return [['Výnos', multiplier(item.yieldMult)], ['Automatická zálivka', item.autoWater ? 'Ano' : 'Ne']];
        case 'nutrients': return [['Výnos', multiplier(item.yieldMult)], ['Bonus ke kvalitě', `+${item.qualBonus} bodů`]];
        case 'climate': return [['Rychlost růstu', multiplier(item.speedMult)], ['Vlhkost', `−${item.humDrop} p. b.`]];
        case 'harvest': return [['Sušicí patra', item.racks], ['Rychlost sušení', multiplier(item.dryMult)],
            ['Nejvyšší stupeň zrání', CURE_LABELS[item.maxCure]], ['Lis', item.hasRosin ? 'Ano' : 'Ne']];
    }
}

function renderEquipmentCatalog() {
    const installed = JSON.stringify(state.gear);
    if (renderedGear !== installed) {
        renderedGear = installed;
        const panel = document.getElementById('gear-categories-list');
        panel.replaceChildren();
        const pendingArt = [];
        observedGearCards = GROWSHOP_CATEGORIES.map(category => {
            const [label, accent, symbol] = gearTheme[category.key];
            const level = state.gear[category.key] || 0;
            const current = category.tiers[level];
            const next = category.tiers[level + 1];
            const card = document.createElement('article');
            card.className = 'gear-display-card';
            card.style.setProperty('--item-accent', accent);
            card.innerHTML = `
                <div class="gear-display-top">
                    <span class="gear-icon" aria-hidden="true">${symbol}</span>
                    <div><h2>${label}</h2><span class="gear-level">Úroveň ${level + 1} / ${category.tiers.length}</span></div>
                </div>
                <div class="gear-art"><img alt=""></div>
                <div class="gear-equipped"><small>Vybaveno</small><strong>${current.name}</strong></div>
                <div class="gear-upgrade"><small>${next ? 'Další vylepšení' : 'Dosažená nejvyšší úroveň'}</small>
                    ${next ? `<strong>${next.name}</strong>` : ''}
                </div>
                <div class="gear-display-actions">
                    <button type="button">Prohlédnout vybavení</button>
                    ${next ? '<button type="button" class="seed-buy-button gear-quick-buy"></button>' : ''}
                </div>`;
            const art = card.querySelector('.gear-art img');
            const sortLevel = next ? level + 1 : level;
            const artKey = category.key + '/' + sortLevel;
            if (gearThumbnails.has(artKey)) art.src = gearThumbnails.get(artKey);
            else pendingArt.push({
                config: gearModel(category.key, sortLevel, next || current, accent),
                show: src => { gearThumbnails.set(artKey, src); art.src = src; }
            });
            const [inspect, buy] = card.querySelectorAll('button');
            inspect.onclick = () => openItemDetail('gear', category.key, next ? level + 1 : level);
            if (buy) {
                buy.textContent = formatMoney(next.cost);
                buy.setAttribute('aria-label', `Koupit ${next.name} za ${formatMoney(next.cost)}`);
                buy.onclick = () => buyGear(category.key);
            }
            panel.appendChild(card);
            return { buy, cost: next?.cost };
        });
        if (pendingArt.length) {
            import('./studio-objects.js').then(({ buildObjectModel }) => objectViewer.renderThumbnails(pendingArt, buildObjectModel))
                .catch(() => {});
        }
    }
    for (const { buy, cost } of observedGearCards) {
        if (buy) buy.disabled = state.cash < cost;
    }
}

function gearModel(kind, level, item, accent) {
    return { kind, level, accent, potCount: item.pots, watts: item.watts, racks: item.racks };
}

function gearDetail(key, level) {
    const category = GROWSHOP_CATEGORIES.find(entry => entry.key === key);
    const installed = state.gear[key] || 0;
    const item = category.tiers[level];
    const [categoryName, accent] = gearTheme[key];
    const status = level === installed ? 'Vybaveno' : level < installed ? 'Nižší úroveň' : 'Vylepšení';
    const canBuy = level > installed; // lze přeskočit nižší úrovně
    return {
        title: item.name, tag: `${categoryName} · ${status}`, desc: item.desc, accent,
        model: gearModel(key, level, item, accent),
        metrics: gearStats(key, item), compare: level !== installed ? gearStats(key, category.tiers[installed]) : [],
        tiers: category.tiers.map((entry, index) => ({
            label: String(index + 1), title: entry.name, current: index === installed, active: index === level
        })),
        note: level > installed + 1 ? `Koupíš rovnou tuhle úroveň – nižší přeskočíš. Teď máš: ${category.tiers[installed].name}` : `Aktuální výbava: ${category.tiers[installed].name}`,
        actions: canBuy ? [{
            label: state.cash < item.cost ? `Chybí ${formatMoney(Math.ceil(item.cost - state.cash))}` : `Koupit za ${formatMoney(item.cost)}`,
            disabled: state.cash < item.cost,
            run: () => buyGear(key, level),
            notice: 'Vylepšení pořízeno a vybaveno.'
        }] : []
    };
}

function plantDetail(index) {
    const pot = state.pots[index];
    if (!pot?.strainId) return;
    const strain = getStrain(pot.strainId);
    const ready = pot.progress >= 100;
    const phase = ready ? 'Připravená ke sklizni' : pot.isFlowering ? 'Květ' : pot.progress < 18 ? 'Sazenice' : 'Vegetace';
    return {
        title: strain.name, tag: `Květináč ${index + 1} · ${phase}`, accent: strain.accent, desc: strain.desc,
        model: { kind: 'plant', slot: index, training: pot.training, level: state.gear.pot, accent: strain.accent, progress: pot.progress, flowering: pot.isFlowering || ready },
        metrics: [['Růst', percentage(pot.progress)], ['Výška', `${value(pot.heightCm)} cm`],
            ['Voda', percentage(pot.water)], ['Živiny', percentage(pot.nutrients)], ['Zdraví', percentage(pot.health)],
            ['Odhad sušiny', grams(calcExpectedDryG(pot, strain))]],
        note: pot.hasMold ? 'Na rostlině je plíseň.' : pot.lightBurn ? 'Rostlina dosáhla výškového limitu stanu.' : '',
        actions: []
    };
}

function harvestDetail(kind, id) {
    const lists = { wet: state.wetStash, net: state.dryingNets, jar: state.curedJars, rosin: state.rosinStash };
    const list = lists[kind];
    const index = list.findIndex(item => String(kind === 'rosin' ? item.strainId : item.id) === String(id));
    if (index < 0) return;
    const item = list[index];
    const strain = getStrain(item.strainId);
    const gear = getGear('harvest');
    const metrics = [];
    const actions = [];
    const tag = { wet: 'Čerstvá sklizeň', net: 'Sušicí síť', jar: 'Sklenice', rosin: 'Live Rosin' }[kind];
    let note = '';
    if (kind === 'wet' || kind === 'net') {
        const dry = batchDryWeight(item, kind === 'net' && item.progress >= 100 ? item.trim || 'careful' : undefined);
        metrics.push(['Čerstvá hmotnost', grams(item.wetGrams)], ['Odhad sušiny', grams(dry)]);
        if (kind === 'wet') {
            const hasRoom = state.dryingNets.length < gear.racks;
            note = `Obsazená patra: ${state.dryingNets.length} / ${gear.racks}`;
            actions.push({ label: 'Pověsit na síť', disabled: !hasRoom, run: () => hangWetOnNet(index) });
        } else {
            const remaining = Math.max(0, 100 - item.progress) / ((100 / 6) * gear.dryMult);
            metrics.push(['Sušení', percentage(item.progress)]);
            note = remaining ? `Zbývá ${formatHours(remaining)}.` : 'Šarže je připravená. Styl trimu můžeš změnit na sušicí síti.';
            actions.push({ label: 'Uložit do sklenice', disabled: remaining > 0, run: () => jarFromNet(index) });
        }
    } else {
        metrics.push(['Množství', grams(item.grams)]);
        if (kind === 'jar') {
            const cure = CURE_LABELS[item.cureLevel] || 'Sušené';
            const canCure = item.cureLevel < gear.maxCure;
            metrics.push(['Zrání', cure], ['Násobek ceny', multiplier(jarPriceMultiplier(item))]);
            note = canCure ? `Další stupeň za ${formatHours(Math.max(0, 6 - item.cureHours))}.`
                : `Aktuální výbava dovoluje nejvýše stupeň ${CURE_LABELS[gear.maxCure]}.`;
            if (canCure && activeTab === 'dry') {
                actions.push({ label: item.burpedToday ? 'Dnes odvětráno' : 'Odvětrat', disabled: item.burpedToday,
                    run: () => burpJar(index), notice: 'Sklenice odvětrána.' });
            }
        }
    }
    if (item.trim) metrics.push(['Trim', item.trim === 'careful' ? 'Pečlivý' : 'Rychlý']);
    if (item.humidity != null) metrics.push(['Vlhkost ve sklenici', percentage(item.humidity)]);
    if (item.quality != null) metrics.push(['Kvalita', percentage(item.quality)]);
    if (kind !== 'rosin') metrics.push(['Propláchnutá', item.flushed ? 'Ano' : 'Ne']);
    return {
        title: kind === 'jar' ? originOf(item).name : strain.name, tag, accent: strain.accent,
        model: { kind, accent: kind === 'jar' ? ['#96be78','#e3ab54','#bf87c9'][originOf(item).style] : strain.accent, amount: Math.min(.9, Math.max(.14, item.grams / 35 || .4)), label: kind === 'jar' ? originOf(item).name : tag.toUpperCase() },
        metrics, note, actions
    };
}

function tradeDetail(id) {
    const order = state.orders.find(entry => String(entry.id) === String(id));
    if (!order) return;
    const buyer = BUYERS_DATA.find(entry => entry.id === order.buyerId) || BUYERS_DATA[0];
    const strain = getStrain(order.strainId);
    const stock = jarForOrder(order);
    const payout = stock ? Math.round(order.offer * jarPriceMultiplier(stock)) : undefined;
    return {
        title: buyer.name, tag: 'Poptávka', desc: buyer.desc, accent: buyer.color,
        model: { kind: 'order', accent: buyer.color, label: buyer.initials },
        metrics: [['Odrůda', strain.name], ['Poptává', grams(order.grams)], ['Nabídka', formatMoney(order.offer)],
            ['Důvěra', `${state.trust[buyer.id] || 1} / 5`], ['Výplata', payout == null ? '—' : formatMoney(payout)],
            ['Požadavek', ORDER_REQUIREMENTS[order.preference] || (order.market === 'informal' ? 'Riziko ztráty reputace' : 'Klubová poptávka')]],
        note: stock ? `V odpovídající sklenici máš ${grams(stock.grams)}.` : 'Chybí množství nebo požadovaná kvalita.',
        actions: [
            { label: order.haggled ? 'Domluveno' : 'Smlouvat', disabled: order.haggled, run: () => haggleOrder(order.id), secondary: true },
            { label: 'Předat poptávku', disabled: !stock, run: () => fulfillOrder(order.id) }
        ]
    };
}

function readItemDetail({ kind, id, level }) {
    if (kind === 'gear') return gearDetail(id, level);
    if (kind === 'plant') return plantDetail(id);
    if (kind === 'order') return tradeDetail(id);
    return harvestDetail(kind, id);
}

function openItemDetail(kind, id, level) {
    selectedDetail = { kind, id, level };
    previousDetail = '';
    const changed = refreshItemDetail();
    if (!changed) return;
    const firstOpen = !itemDialog.open;
    if (firstOpen) itemDialog.showModal();
    document.getElementById('object-feedback').textContent = '';
    const entry = readItemDetail(selectedDetail);
    itemViewer.open(itemDialog.querySelector('.seed-detail-viewport'),
        async () => (await import('./studio-objects.js')).buildObjectModel(entry.model),
        entry.accent, entry.model.kind === 'light' && entry.model.level > 0 ? [-.31, -.47, .04] : undefined);
    if (!firstOpen && kind === 'gear') itemDialog.querySelector('.object-tiers [aria-pressed="true"]')?.focus();
}

function replaceText(id, text) {
    const element = document.getElementById(id);
    if (element.textContent !== text) element.textContent = text;
}

function refreshItemDetail() {
    if (!selectedDetail) return false;
    const detail = readItemDetail(selectedDetail);
    if (!detail) {
        if (itemDialog.open) itemDialog.close();
        return false;
    }
    const snapshot = JSON.stringify([detail.metrics, detail.note, detail.tiers, detail.actions]);
    const oldSnapshot = previousDetail;
    if (snapshot === oldSnapshot) return true;
    previousDetail = snapshot;
    itemDialog.style.setProperty('--seed-color', detail.accent);
    replaceText('object-title', detail.title);
    replaceText('object-tag', detail.tag);
    replaceText('object-desc', detail.desc || '');
    replaceText('object-note', detail.note || '');
    const stats = document.getElementById('object-stats');
    stats.replaceChildren(...detail.metrics.map(([name, metric], i) => {
        const cell = document.createElement('div');
        const title = document.createElement('dt');
        const amount = document.createElement('dd');
        title.textContent = name;
        amount.textContent = metric;
        cell.append(title, amount);
        const equipped = detail.compare?.[i]?.[1];
        if (equipped != null && equipped !== metric) {
            const compare = document.createElement('small');
            compare.textContent = `Nyní ${equipped}`;
            amount.append(compare);
        }
        return cell;
    }));
    const tiers = itemDialog.querySelector('.object-tiers');
    if (!oldSnapshot) {
        tiers.replaceChildren(...(detail.tiers || []).map((tier, i) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = tier.label;
            button.classList.toggle('is-equipped', tier.current);
            button.setAttribute('aria-label', `Úroveň ${tier.label}: ${tier.title}`);
            button.setAttribute('aria-pressed', String(tier.active));
            button.onclick = () => openItemDetail('gear', selectedDetail.id, i);
            return button;
        }));
    } else {
        [...tiers.children].forEach((button, i) => button.classList.toggle('is-equipped', Boolean(detail.tiers?.[i]?.current)));
    }

    const actions = itemDialog.querySelector('.object-actions');
    while (actions.children.length > detail.actions.length) actions.lastElementChild.remove();
    for (const [i, action] of detail.actions.entries()) {
        const button = actions.children[i] || actions.appendChild(document.createElement('button'));
        button.type = 'button';
        button.className = action.secondary ? '' : 'seed-buy-button';
        if (button.textContent !== action.label) button.textContent = action.label;
        button.disabled = Boolean(action.disabled);
        button.onclick = () => {
            const activeAction = selectedDetail && readItemDetail(selectedDetail)?.actions[i];
            if (!activeAction || activeAction.disabled) return;
            const result = activeAction.run();
            refreshItemDetail();
            if (result !== false && activeAction.notice) replaceText('object-feedback', activeAction.notice);
        };
    }
    return true;
}

itemDialog.addEventListener('close', () => {
    if (itemDialog.open) return;
    selectedDetail = undefined;
    previousDetail = '';
    itemViewer.close();
});
