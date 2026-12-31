// Combat engine: enemy lifecycle, clicks, DoTs, player HP/mana, waves, death, NG+.
import { el, fmt, clamp } from './util.js';
import { url, getManifest } from './assets.js';
import * as B from './data/balance.js';
import {
  LOCATIONS, locationIndexForWave, waveInLocation,
  isBossWave, isUniqueBossWave, bossIndexForWave,
  MONSTERS_PER_WAVE, TOTAL_WAVES,
} from './data/locations.js';
import { saveState } from './state.js';
import { toast } from './ui/toast.js';

export class Combat {
  constructor(state, refs) {
    this.state = state;
    this.refs = refs;         // DOM references from game.js
    this.running = false;
    this.enemy = null;
    const maxHp = B.playerMaxHp(state);
    this.player = {
      hp: maxHp, maxHp,
      mana: B.playerMaxMana(state),
    };
    this.raf = 0;
    this.last = 0;
    this.dotNumberTimer = 0;
    this._boundClick = (e) => this.onEnemyClick(e);
  }

  start() {
    this.running = true;
    // Listen on the whole combat area — a generous click target.
    this.refs.combatArea.addEventListener('pointerdown', this._boundClick);
    this.spawn();
    this.updatePlayerBars();
    this.last = performance.now();
    const loop = (t) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      this.tick(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.refs.combatArea.removeEventListener('pointerdown', this._boundClick);
  }

  /* ---------------- enemy lifecycle ---------------- */

  makeEnemy() {
    const st = this.state;
    const w = st.wave;
    const m = getManifest();
    const loc = LOCATIONS[locationIndexForWave(w)];
    const li = String(loc.id);

    if (isUniqueBossWave(w)) {
      return {
        kind: 'unique', name: loc.uniqueBoss,
        sub: `Unique Boss · Wave ${w}`,
        sprite: m.uniqueBosses[locationIndexForWave(w)],
        hp: B.uniqueHp(w, st.ng), maxHp: B.uniqueHp(w, st.ng),
        dmg: B.uniqueDamage(w, st.ng, 1),
        interval: B.ENEMY_ATTACK_INTERVAL.unique,
        timer: B.ENEMY_ATTACK_INTERVAL.unique,
        phase: 1, dots: [],
      };
    }
    if (isBossWave(w)) {
      const bi = bossIndexForWave(w);
      return {
        kind: 'boss', name: loc.bosses[bi],
        sub: `Boss · Wave ${w}`,
        sprite: m.bosses[li][bi],
        hp: B.bossHp(w, st.ng), maxHp: B.bossHp(w, st.ng),
        dmg: B.bossDamage(w, st.ng),
        interval: B.ENEMY_ATTACK_INTERVAL.boss,
        timer: B.ENEMY_ATTACK_INTERVAL.boss,
        phase: 1, dots: [],
      };
    }
    const mi = (waveInLocation(w) + st.waveKills - 1) % 10;
    return {
      kind: 'mob', name: loc.monsters[mi],
      sub: `Wave ${w} · ${st.waveKills + 1} / ${MONSTERS_PER_WAVE}`,
      sprite: m.monsters[li][mi],
      hp: B.mobHp(w, st.ng), maxHp: B.mobHp(w, st.ng),
      dmg: B.mobDamage(w, st.ng),
      interval: B.ENEMY_ATTACK_INTERVAL.mob,
      timer: B.ENEMY_ATTACK_INTERVAL.mob,
      phase: 1, dots: [],
    };
  }

  spawn() {
    const st = this.state;
    const r = this.refs;

    if (st.ngPlusReady) { this.showNgButton(); return; }

    this.enemy = this.makeEnemy();

    // location background swap
    const loc = LOCATIONS[locationIndexForWave(st.wave)];
    const bgUrl = `url(${url(loc.bg)})`;
    if (r.bg.dataset.cur !== loc.bg) {
      r.bg.dataset.cur = loc.bg;
      r.bg.style.opacity = '0';
      setTimeout(() => { r.bg.style.backgroundImage = bgUrl; r.bg.style.opacity = '1'; }, 260);
      this.banner(loc.name, `Location ${loc.id} / 10`);
    }

    r.name.textContent = this.enemy.name;
    r.sub.textContent = this.enemy.sub;
    r.sprite.src = url(this.enemy.sprite);
    r.sprite.classList.remove('phase2', 'phase3');
    r.sprite.classList.add('spawn');
    setTimeout(() => r.sprite.classList.remove('spawn'), 400);
    this.updateEnemyBar();
    this.updateTop();
  }

  /* ---------------- clicking ---------------- */

  onEnemyClick(e) {
    if (!this.enemy || this.enemy.hp <= 0 || !this.running) return;
    const st = this.state;

    let dmg = B.playerClickDamage(st) * (0.9 + Math.random() * 0.2);
    const crit = Math.random() * 100 < B.playerCritChance(st);
    if (crit) dmg *= B.playerCritMult(st);

    // weapon archetype hooks
    const weapon = st.equipment.weapon;
    const dotMult = B.playerDotMult(st);
    if (weapon && weapon.archetype === 'magic') {
      dmg += B.playerMaxMana(st) * 0.1;
    } else if (weapon && weapon.archetype === 'poison') {
      this.addDot('poison', dmg * 0.35 * dotMult, 5);
    } else if (weapon && weapon.archetype === 'bleed') {
      this.addDot('bleed', dmg * 0.45 * dotMult, 4);
    }

    this.hitEnemy(dmg, crit);

    // lifesteal
    const lifesteal = B.playerLifesteal(st);
    if (lifesteal > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * lifesteal);
      this.updatePlayerBars();
    }
    this.flashSprite();

    // click position damage number
    const rect = this.refs.combatArea.getBoundingClientRect();
    const x = (e.clientX || rect.width / 2) - rect.left;
    const y = (e.clientY || rect.height / 2) - rect.top;
    this.damageNumber(dmg, x, y, crit ? 'crit' : 'hit');
  }

  addDot(type, totalDamage, duration) {
    const dots = this.enemy.dots;
    const existing = dots.find(d => d.type === type);
    const dps = totalDamage / duration;
    if (existing) {
      existing.dps += dps;                    // stacking
      existing.remaining = duration;          // refresh
      if (type === 'bleed' && existing.stacks < 5) existing.stacks++;
    } else {
      dots.push({ type, dps, remaining: duration, stacks: 1 });
    }
  }

  hitEnemy(dmg) {
    const en = this.enemy;
    if (!en) return;
    en.hp -= dmg;

    // unique boss phase transitions
    if (en.kind === 'unique') {
      const frac = en.hp / en.maxHp;
      const newPhase = frac <= B.PHASE_THRESHOLDS[1] ? 3 : frac <= B.PHASE_THRESHOLDS[0] ? 2 : 1;
      if (newPhase > en.phase && en.hp > 0) {
        en.phase = newPhase;
        en.dmg = B.uniqueDamage(this.state.wave, this.state.ng, newPhase);
        en.interval = B.ENEMY_ATTACK_INTERVAL.unique * B.phaseIntervalMult(newPhase);
        this.refs.sprite.classList.remove('phase2', 'phase3');
        this.refs.sprite.classList.add(`phase${newPhase}`);
        const roman = ['I', 'II', 'III'][newPhase - 1];
        this.banner(`Phase ${roman}`, en.name);
      }
    }

    if (en.hp <= 0) this.killEnemy();
    else this.updateEnemyBar();
  }

  /* ---------------- kill & rewards ---------------- */

  killEnemy() {
    const st = this.state;
    const en = this.enemy;
    const m = getManifest();
    st.totalKills++;

    const soulsGain = Math.round(
      (en.kind === 'mob' ? B.mobSouls(st.wave, st.ng)
        : en.kind === 'boss' ? B.bossSouls(st.wave, st.ng)
        : B.uniqueSouls(st.wave, st.ng)) * B.playerSoulGain(st));
    st.souls += soulsGain;

    // chest drops
    if (en.kind === 'mob') {
      if (Math.random() < B.playerChestChance(st)) {
        this.dropChest(B.rollChestRarity());
      }
    } else if (en.kind === 'boss') {
      this.dropChest(4);                       // guaranteed legendary
      this.dropRing();
    } else {
      this.dropChest(5);                       // guaranteed mythic
      this.dropSoul();
    }

    // wave progression
    if (en.kind === 'mob') {
      st.waveKills++;
      if (st.waveKills >= MONSTERS_PER_WAVE) {
        st.waveKills = 0;
        st.wave++;
      }
    } else {
      st.waveKills = 0;
      if (en.kind === 'unique' && st.wave === TOTAL_WAVES) {
        st.finalBossDead = true;
        st.ngPlusReady = true;
        saveState(st);
        this.showNgButton();
        this.updateTop();
        return;
      }
      st.wave++;
    }

    if (st.wave % 5 === 0 || en.kind !== 'mob') saveState(st);
    this.enemy = null;
    this.spawn();
  }

  dropChest(rarityIdx) {
    const st = this.state;
    st.chests[rarityIdx] = (st.chests[rarityIdx] || 0) + 1;
    const m = getManifest();
    const rarity = B.RARITIES[rarityIdx];
    toast({
      img: url(m.chests[rarityIdx]),
      title: `${rarity[0].toUpperCase() + rarity.slice(1)} Chest`,
      sub: 'Added to your stash',
      color: B.RARITY_COLORS[rarity],
    });
    this.refs.renderChests();
  }

  dropRing() {
    const st = this.state;
    const remaining = [];
    for (let i = 0; i < 30; i++) if (!st.ringsCollected.includes(i)) remaining.push(i);
    if (!remaining.length) return;
    const id = remaining[Math.floor(Math.random() * remaining.length)];
    st.ringsCollected.push(id);
    const m = getManifest();
    toast({
      img: url(m.rings[id]),
      title: 'Ring Obtained',
      sub: `${st.ringsCollected.length} / 30 collected`,
      color: B.RARITY_COLORS.legendary,
    });
  }

  dropSoul() {
    const st = this.state;
    const ubossId = locationIndexForWave(st.wave) + 1;
    const m = getManifest();
    // NG++ and beyond: unique bosses stop dropping souls (both rewards claimed).
    const rewards = Object.keys(st.soulRewards).filter(k => k.endsWith(`:${ubossId}`)).length;
    if (rewards >= 2) return;
    st.bossSouls.push({ uboss: ubossId, cycle: st.ng });
    toast({
      img: url(m.souls[ubossId - 1]),
      title: 'Boss Soul Acquired',
      sub: 'Exchange it in the Souls tab',
      color: B.RARITY_COLORS.unique,
    });
  }

  /* ---------------- NG+ ---------------- */

  showNgButton() {
    const r = this.refs;
    this.enemy = null;
    r.name.textContent = 'The Void is silent…';
    r.sub.textContent = 'Final boss defeated';
    r.sprite.src = '';
    r.hpFill.style.width = '0%';
    r.hpText.textContent = '';
    const btn = el('button', 'ng-btn', `Begin NG+${this.state.ng + 1}`);
    btn.addEventListener('click', () => { btn.remove(); this.doNgPlus(); });
    r.combatArea.appendChild(btn);
  }

  doNgPlus() {
    const st = this.state;
    st.ng++;
    st.wave = 1;
    st.waveKills = 0;
    st.finalBossDead = false;
    st.ngPlusReady = false;
    // NG+ wipes soul-bought stat levels, keeps equipment (Dark Souls style).
    for (const k of Object.keys(st.stats)) st.stats[k] = 0;
    this.player.maxHp = B.playerMaxHp(st);
    this.player.hp = this.player.maxHp;
    saveState(st);
    toast({ title: `NG+${st.ng} begins`, sub: 'The damned return, stronger than before', color: '#ffd700' });
    this.spawn();
  }

  /* ---------------- player damage / death ---------------- */

  hitPlayer(rawDmg) {
    const st = this.state;
    const dmg = Math.max(1, Math.round(
      B.mitigateDamage(rawDmg, B.playerDefense(st), st.wave)));
    this.player.hp -= dmg;
    this.flashRed();
    const rect = this.refs.hpBarWrap.getBoundingClientRect();
    this.damageNumber(dmg, rect.left + rect.width / 2, rect.top - 4, 'player');
    if (this.player.hp <= 0) this.die();
    this.updatePlayerBars();
  }

  die() {
    const st = this.state;
    st.deaths++;
    const lost = Math.floor(st.souls * 0.2);
    st.souls -= lost;
    st.waveKills = 0;                       // wave rolls back to its first monster
    this.player.hp = this.player.maxHp;
    this.player.mana = B.playerMaxMana(st);
    saveState(st);
    this.showDeathOverlay(lost);
    this.enemy = null;
    this.spawn();
  }

  /* ---------------- per-frame ---------------- */

  tick(dt) {
    const st = this.state;
    const en = this.enemy;

    if (en && en.hp > 0) {
      // enemy attacks
      en.timer -= dt;
      if (en.timer <= 0) {
        en.timer = en.interval;
        this.hitPlayer(en.dmg);
      }
      // damage over time
      if (en.dots.length) {
        let dotDmg = 0;
        for (const d of en.dots) {
          d.remaining -= dt;
          dotDmg += d.dps * dt * (d.stacks || 1);
        }
        en.dots = en.dots.filter(d => d.remaining > 0);
        if (dotDmg > 0) {
          en.hp -= dotDmg;
          this.dotNumberTimer -= dt;
          if (this.dotNumberTimer <= 0) {
            this.dotNumberTimer = 0.6;
            const rect = this.refs.sprite.getBoundingClientRect();
            const area = this.refs.combatArea.getBoundingClientRect();
            const hasPoison = en.dots.some(d => d.type === 'poison');
            this.damageNumber(dotDmg * Math.max(0.5, en.dots.length ? 1 : 1),
              rect.left - area.left + rect.width / 2 + (Math.random() * 60 - 30),
              rect.top - area.top + 20, hasPoison ? 'poison' : 'bleed');
          }
          if (en.hp <= 0) { this.killEnemy(); return; }
          this.updateEnemyBar();
        }
      }
    }

    // regen
    const maxHp = B.playerMaxHp(st);
    this.player.maxHp = maxHp;
    if (this.player.hp < maxHp) {
      this.player.hp = Math.min(maxHp, this.player.hp + maxHp * B.playerHpRegenPct(st) * dt);
    }
    const maxMana = B.playerMaxMana(st);
    if (this.player.mana < maxMana) {
      this.player.mana = Math.min(maxMana, this.player.mana + B.playerManaRegen(st) * dt);
    }
    this.updatePlayerBars();
  }

  /* ---------------- UI helpers ---------------- */

  updateEnemyBar() {
    const en = this.enemy;
    if (!en) return;
    const pct = clamp((en.hp / en.maxHp) * 100, 0, 100);
    this.refs.hpFill.style.width = `${pct}%`;
    this.refs.hpText.textContent = `${fmt(Math.max(0, Math.ceil(en.hp)))} / ${fmt(en.maxHp)}`;
  }

  updatePlayerBars() {
    const st = this.state;
    const r = this.refs;
    const hpPct = clamp((this.player.hp / this.player.maxHp) * 100, 0, 100);
    r.playerHpFill.style.width = `${hpPct}%`;
    r.playerHpText.textContent = `${Math.ceil(this.player.hp)} / ${this.player.maxHp}`;
    const maxMana = B.playerMaxMana(st);
    r.manaFill.style.width = `${clamp((this.player.mana / maxMana) * 100, 0, 100)}%`;
    r.manaText.textContent = `${Math.floor(this.player.mana)} / ${maxMana}`;
    r.soulsVal.textContent = fmt(st.souls);
  }

  updateTop() {
    const st = this.state;
    const r = this.refs;
    const loc = LOCATIONS[locationIndexForWave(st.wave)];
    r.waveVal.textContent = `${st.wave} / ${TOTAL_WAVES}`;
    r.locVal.textContent = `· ${loc.name}${st.ng > 0 ? ` · NG+${st.ng}` : ''}`;
    r.soulsVal.textContent = fmt(st.souls);
  }

  damageNumber(amount, x, y, type) {
    const n = el('div', `dmg-num ${type}`, type === 'player' ? `-${fmt(amount)}` : fmt(amount));
    const jitter = 24;
    n.style.left = `${x + (Math.random() * jitter - jitter / 2)}px`;
    n.style.top = `${y + (Math.random() * 10 - 5)}px`;
    this.refs.combatArea.appendChild(n);
    n.addEventListener('animationend', () => n.remove());
  }

  flashSprite() {
    const s = this.refs.sprite;
    s.style.filter = 'brightness(2.4) drop-shadow(0 14px 22px rgba(0,0,0,.75))';
    clearTimeout(this._flashT);
    this._flashT = setTimeout(() => { s.style.filter = ''; }, 70);
  }

  flashRed() {
    const f = this.refs.flash;
    f.classList.add('on');
    this.refs.combatArea.classList.add('shake');
    clearTimeout(this._redT);
    this._redT = setTimeout(() => {
      f.classList.remove('on');
      this.refs.combatArea.classList.remove('shake');
    }, 200);
  }

  banner(title, sub) {
    const b = el('div', 'loc-banner');
    b.appendChild(el('div', 'lb-title', title));
    if (sub) b.appendChild(el('div', 'lb-sub', sub));
    this.refs.combatArea.appendChild(b);
    setTimeout(() => b.classList.add('show'), 30);
    setTimeout(() => { b.classList.remove('show'); }, 1800);
    setTimeout(() => b.remove(), 2300);
  }

  showDeathOverlay(lostSouls) {
    const o = el('div', 'death-overlay');
    o.appendChild(el('div', 'death-title', 'YOU DIED'));
    o.appendChild(el('div', 'death-sub', `${fmt(lostSouls)} souls lost · the wave begins anew`));
    this.refs.combatArea.appendChild(o);
    setTimeout(() => o.classList.add('show'), 30);
    setTimeout(() => { o.classList.remove('show'); }, 2400);
    setTimeout(() => o.remove(), 3000);
  }
}
