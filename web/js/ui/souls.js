// Souls tab: exchange unique boss souls for their weapon or cursed ring.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { LOCATIONS } from '../data/locations.js';
import { UNIQUE_WEAPONS } from '../data/weapons.js';
import { CURSED_RINGS } from '../data/rings.js';
import { makeUniqueWeapon } from '../data/itemgen.js';
import { uniqueSouls } from '../data/balance.js';
import { toast } from './toast.js';
import { sfx } from '../audio.js';

function rewardsTaken(state, uboss) {
  const taken = { weapon: false, ring: false };
  for (const [key, val] of Object.entries(state.soulRewards)) {
    if (key.endsWith(`:${uboss}`)) taken[val] = true;
  }
  return taken;
}

export function renderSouls(body, state, ctx) {
  clear(body);
  const m = getManifest();

  if (!state.bossSouls.length) {
    body.appendChild(el('div', 'stub',
      'No boss souls yet.<br>Unique bosses await on waves <b>100, 200, 300 …</b><br>Each soul trades for the boss&rsquo;s <b>weapon</b> or <b>cursed ring</b>.'));
    return;
  }

  body.appendChild(el('div', 'inv-hint',
    'Each soul buys one reward. Claim the other in your next cycle (NG+).'));

  const grid = el('div', 'soul-grid');
  state.bossSouls.forEach((soul, idx) => {
    const ub = soul.uboss ?? soul;          // tolerate legacy numeric entries
    const cycle = soul.cycle ?? 0;
    const taken = rewardsTaken(state, ub);
    const loc = LOCATIONS[ub - 1];

    const card = el('div', 'soul-card');
    const head = el('div', 'soul-head');
    const bossImg = el('img', 'soul-boss-img');
    bossImg.src = url(m.uniqueBosses[ub - 1]);
    bossImg.draggable = false;
    head.appendChild(bossImg);
    const headText = el('div');
    headText.appendChild(el('div', 'soul-boss-name', loc.uniqueBoss));
    headText.appendChild(el('div', 'soul-boss-sub',
      cycle > 0 ? `Soul · NG+${cycle}` : 'Soul of a fallen god'));
    head.appendChild(headText);
    const soulImg = el('img', 'soul-orb');
    soulImg.src = url(m.souls[ub - 1]);
    soulImg.draggable = false;
    head.appendChild(soulImg);
    card.appendChild(head);

    const options = el('div', 'soul-options');
    options.appendChild(optionCard({
      img: url(m.uniqueWeapons[ub - 1]),
      name: UNIQUE_WEAPONS[ub - 1].name,
      flavor: UNIQUE_WEAPONS[ub - 1].affixText,
      locked: taken.weapon,
      onPick: () => claim(state, ctx, idx, 'weapon'),
    }));
    options.appendChild(optionCard({
      img: url(m.cursedRings[ub - 1]),
      name: CURSED_RINGS[ub - 1].name,
      flavor: CURSED_RINGS[ub - 1].flavor,
      locked: taken.ring,
      onPick: () => claim(state, ctx, idx, 'ring'),
    }));
    card.appendChild(options);

    if (taken.weapon && taken.ring) {
      const btn = el('button', null, `Consume soul · +${fmt(uniqueSouls(state.wave, state.ng) * 5)} souls`);
      btn.addEventListener('click', () => {
        state.souls += Math.round(uniqueSouls(state.wave, state.ng) * 5);
        state.bossSouls.splice(idx, 1);
        ctx.refresh();
      });
      card.appendChild(btn);
    }
    grid.appendChild(card);
  });
  body.appendChild(grid);
}

function optionCard({ img, name, flavor, locked, onPick }) {
  const card = el('div', `soul-option${locked ? ' locked' : ''}`);
  const i = el('img');
  i.src = img;
  i.draggable = false;
  card.appendChild(i);
  card.appendChild(el('div', 'so-name', name));
  card.appendChild(el('div', 'so-flavor', flavor));
  if (locked) {
    card.appendChild(el('div', 'so-locked', 'Already claimed'));
  } else {
    const btn = el('button', null, 'Claim');
    btn.addEventListener('click', onPick);
    card.appendChild(btn);
  }
  return card;
}

function claim(state, ctx, soulIdx, choice) {
  const soul = state.bossSouls[soulIdx];
  const ub = soul.uboss ?? soul;
  const cycle = soul.cycle ?? 0;
  const m = getManifest();

  if (choice === 'weapon') {
    if (state.inventory.length >= ctx.INVENTORY_CAP) {
      ctx.toastWarn('Inventory is full — sell some items first');
      return;
    }
    const weapon = makeUniqueWeapon(ub, state.wave);
    state.inventory.push(weapon);
    sfx.soul();
    toast({ img: url(m.uniqueWeapons[ub - 1]), title: weapon.name, sub: 'Unique weapon claimed', color: '#ffd700' });
  } else {
    state.cursedRings.push(ub - 1);
    sfx.soul();
    toast({ img: url(m.cursedRings[ub - 1]), title: CURSED_RINGS[ub - 1].name, sub: 'Cursed ring claimed — equip it in the ring slots', color: '#e05252' });
  }
  state.soulRewards[`${cycle}:${ub}`] = choice;
  state.bossSouls.splice(soulIdx, 1);
  ctx.refresh();
}
