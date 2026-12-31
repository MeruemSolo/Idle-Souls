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
import { SPELLS, SCHOOL_INFO } from './data/spells.js';
import { sfx } from './audio.js';
import { isScreenOpen } from './ui/screens.js';
import { getSettings } from './settings.js';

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
    this.cooldowns = {};              // spellId -> seconds remaining
    this.buffs = [];                  // [{ stat, pct, remaining }]
    this.trauma = 0;                  // screen shake energy 0..1 (decays in real time)
    this.hitStop = 0;                 // seconds of frozen simulation (juice)
    this.paused = false;              // mob fights only — bosses never wait
    this._boundClick = (e) => this.onEnemyClick(e);
    this._boundKeys = (e) => this.onKey(e);
  }

  start() {
    this.running = true;
    // Listen on the whole combat area — a generous click target.
    this.refs.combatArea.addEventListener('pointerdown', this._boundClick);
    window.addEventListener('keydown', this._boundKeys);
    this.spawn();
    this.updatePlayerBars();
    this.last = performance.now();
    const loop = (t) => {
      if (!this.running) return;
      const realDt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      let dt = realDt;
      if (this.hitStop > 0) {           // freeze the sim, keep real-time decay
        this.hitStop -= realDt;
        dt = 0;
      }
      this.tick(dt);
      this.decayShake(realDt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.refs.combatArea.removeEventListener('pointerdown', this._boundClick);
    window.removeEventListener('keydown', this._boundKeys);
  }

  /** Pause is mercy — granted only against common monsters. */
  canPause() { return !this.enemy || this.enemy.kind === 'mob'; }

  setPaused(v) {
    this.paused = !!v;
    if (this.refs.pausedBadge) this.refs.pausedBadge.classList.toggle('show', this.paused);
  }

  onKey(e) {
    if (e.repeat || !this.running || isScreenOpen()) return;
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx >= 0) this.castSpell(idx);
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
    if (this.paused && !this.canPause()) this.setPaused(false);   // bosses break the rest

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
    r.sprite.style.visibility = '';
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

    let dmg = B.playerClickDamage(st) * (0.9 + Math.random() * 0.2) * this.buffMult('damagePct');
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
    if (crit) sfx.crit(); else sfx.hit();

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
    this.addTrauma(crit ? 0.22 : 0.09);
    if (crit) this.stopTime(0.045);
    this.spawnParticles(x, y, crit ? '#ffd75a' : '#d8cdbb', crit ? 12 : 5, crit ? 110 : 60);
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

  /* ---------------- spells ---------------- */

  buffMult(stat) {
    let m = 1;
    for (const b of this.buffs) if (b.stat === stat) m += b.pct / 100;
    return m;
  }

  castSpell(slotIdx) {
    const st = this.state;
    const spellId = st.spells.equipped[slotIdx];
    if (spellId === null || spellId === undefined) return;
    const spell = SPELLS[spellId];
    if (!spell) return;
    if ((this.cooldowns[spellId] || 0) > 0) return;

    const maxMana = B.playerMaxMana(st);
    if (this.player.mana < spell.manaCost) {
      this.refs.manaFill.parentElement.classList.add('flash-need');
      setTimeout(() => this.refs.manaFill.parentElement.classList.remove('flash-need'), 300);
      return;
    }
    this.player.mana -= spell.manaCost;
    this.cooldowns[spellId] = spell.cooldown;

    const fx = spell.effect;
    const schoolColor = SCHOOL_INFO[spell.school].color;
    const dmgBase = B.playerClickDamage(st) * this.buffMult('damagePct') * B.playerSpellDmgMult(st);

    const rect = this.refs.sprite.getBoundingClientRect();
    const area = this.refs.combatArea.getBoundingClientRect();
    const cx = rect.left - area.left + rect.width / 2;
    const cy = rect.top - area.top + rect.height / 3;

    switch (fx.type) {
      case 'damage': {
        let dmg = dmgBase * fx.mult;
        const critChance = B.playerCritChance(st) + (fx.bonusCrit || 0);
        const isCrit = fx.alwaysCrit || Math.random() * 100 < critChance;
        if (isCrit) dmg *= B.playerCritMult(st);
        if (this.enemy && this.enemy.hp > 0) {
          this.hitEnemy(dmg);
          this.damageNumber(dmg, cx, cy, isCrit ? 'crit' : 'hit');
          this.flashSprite();
          this.spawnParticles(cx, cy, schoolColor, 14, 120);
        }
        if (fx.healPct) this.healPlayer(dmg * fx.healPct / 100);
        if (fx.stun && this.enemy) this.enemy.frozen = Math.max(this.enemy.frozen || 0, fx.stun);
        if (fx.slow && this.enemy) this.applySlow(fx.slow, fx.slowDuration || 4);
        break;
      }
      case 'dot': {
        if (this.enemy && this.enemy.hp > 0) {
          this.addDot(fx.dotType, dmgBase * fx.mult, fx.duration);
          this.flashSprite();
        }
        break;
      }
      case 'buff': {
        this.buffs.push({ stat: fx.stat, pct: fx.pct, remaining: fx.duration });
        this.banner(spell.name, `${fx.pct > 0 ? '+' : ''}${fx.pct}% for ${fx.duration}s`);
        break;
      }
      case 'heal': {
        this.healPlayer(this.player.maxHp * fx.pct / 100);
        this.damageNumber(this.player.maxHp * fx.pct / 100, cx, cy, 'heal');
        break;
      }
      case 'slow': {
        this.applySlow(fx.pct, fx.duration);
        break;
      }
      case 'freeze': {
        if (this.enemy) {
          this.enemy.frozen = Math.max(this.enemy.frozen || 0, fx.duration);
          const dmg = dmgBase * (fx.mult || 0);
          if (dmg > 0) { this.hitEnemy(dmg); this.damageNumber(dmg, cx, cy, 'hit'); }
          this.refs.sprite.classList.add('frozen');
          this.spawnParticles(cx, cy, schoolColor, 12, 100);
        }
        break;
      }
      default:
        break;
    }
    this.castFlash(schoolColor);
    sfx.cast(spell.school);
    this.updatePlayerBars();
    this.updateSpellBar();
  }

  applySlow(pct, duration) {
    if (!this.enemy) return;
    this.enemy.slowPct = pct;
    this.enemy.slowRemaining = duration;
  }

  healPlayer(amount) {
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
    this.updatePlayerBars();
  }

  castFlash(color) {
    if (getSettings().reduceFlash) return;
    const f = this.refs.spellFlash;
    f.style.boxShadow = `inset 0 0 90px ${color}`;
    f.classList.add('on');
    clearTimeout(this._spellFlashT);
    this._spellFlashT = setTimeout(() => f.classList.remove('on'), 220);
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
    sfx.kill();
    const kc = this.spriteCenter();
    const big = en.kind !== 'mob';
    this.addTrauma(big ? 0.55 : 0.26);
    this.stopTime(big ? 0.12 : 0.05);
    this.spawnParticles(kc.x, kc.y, big ? '#ffd75a' : '#c9b48a', big ? 26 : 10, big ? 150 : 90);
    this.soulWisp();

    const soulsGain = Math.round(
      (en.kind === 'mob' ? B.mobSouls(st.wave, st.ng)
        : en.kind === 'boss' ? B.bossSouls(st.wave, st.ng)
        : B.uniqueSouls(st.wave, st.ng)) * B.playerSoulGain(st) * this.buffMult('soulsPct'));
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
    sfx.chest();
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
    sfx.ring();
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
    sfx.soul();
  }

  /* ---------------- NG+ ---------------- */

  showNgButton() {
    const r = this.refs;
    this.enemy = null;
    if (r.combatArea.querySelector('.ng-btn')) return;   // already shown
    r.name.textContent = 'The Void is silent…';
    r.sub.textContent = 'The final soul has fallen';
    r.sprite.style.visibility = 'hidden';
    r.hpFill.style.width = '0%';
    r.hpText.textContent = '';
    this.banner('VICTORY', 'The last of the damned is undone');
    sfx.ng();
    const btn = el('button', 'ng-btn', `Begin NG+${this.state.ng + 1}`);
    btn.addEventListener('click', () => { btn.remove(); sfx.ng(); this.doNgPlus(); });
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
    this.player.mana = B.playerMaxMana(st);
    this.cooldowns = {};
    this.buffs = [];
    this.updateBuffChips();
    this.updateSpellBar();
    saveState(st);
    toast({ title: `NG+${st.ng} begins`, sub: 'The damned return, stronger than before', color: '#ffd700' });
    this.spawn();
  }

  /* ---------------- player damage / death ---------------- */

  hitPlayer(rawDmg) {
    const st = this.state;
    const down = this.enemy && this.enemy.dmgDownRemaining > 0 ? (this.enemy.dmgDownPct || 0) / 100 : 0;
    const dmg = Math.max(1, Math.round(
      B.mitigateDamage(rawDmg * (1 - down), B.playerDefense(st), st.wave)));
    this.player.hp -= dmg;
    sfx.playerHit();
    this.addTrauma(0.32);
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
    sfx.death();
    this.addTrauma(0.85);
    this.stopTime(0.12);
    this.showDeathOverlay(lost);
    this.enemy = null;
    this.spawn();
  }

  /* ---------------- per-frame ---------------- */

  tick(dt) {
    if (this.paused) { this.updatePlayerBars(); return; }
    const st = this.state;
    const en = this.enemy;

    if (en && en.hp > 0) {
      // frozen: attack timer paused
      if (en.frozen > 0) {
        en.frozen -= dt;
        if (en.frozen <= 0) this.refs.sprite.classList.remove('frozen');
      } else {
        const slowMult = en.slowRemaining > 0 ? 1 + (en.slowPct || 0) / 100 : 1;
        en.timer -= dt / slowMult;
        if (en.timer <= 0) {
          en.timer = en.interval;
          this.hitPlayer(en.dmg);
        }
      }
      if (en.slowRemaining > 0) en.slowRemaining -= dt;
      if (en.dmgDownRemaining > 0) en.dmgDownRemaining -= dt;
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
            const dotType = en.dots.length ? en.dots[0].type : 'bleed';
            this.damageNumber(dotDmg,
              rect.left - area.left + rect.width / 2 + (Math.random() * 60 - 30),
              rect.top - area.top + 20, dotType);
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

    // spell cooldowns
    let cdActive = false;
    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) {
        this.cooldowns[k] -= dt;
        cdActive = true;
      }
    }
    // player buffs
    if (this.buffs.length) {
      for (const b of this.buffs) b.remaining -= dt;
      const before = this.buffs.length;
      this.buffs = this.buffs.filter(b => b.remaining > 0);
      this.updateBuffChips();
    }
    if (cdActive || this._spellBarDirty) {
      this._spellBarDirty = false;
      this.updateSpellBar();
    }

    this.updatePlayerBars();
  }

  updateSpellBar() {
    const st = this.state;
    const r = this.refs;
    if (!r.spellSlots) return;
    st.spells.equipped.forEach((id, i) => {
      const slot = r.spellSlots[i];
      if (!slot) return;
      const spell = id !== null && id !== undefined ? SPELLS[id] : null;
      const cd = spell ? Math.max(0, this.cooldowns[id] || 0) : 0;
      slot.classList.toggle('on-cd', cd > 0);
      slot.classList.toggle('no-mana', !!spell && this.player.mana < spell.manaCost);
      if (slot._cover) {
        slot._cover.style.height = spell ? `${(cd / spell.cooldown) * 100}%` : '0%';
      }
    });
  }

  updateBuffChips() {
    const c = this.refs.buffChips;
    if (!c) return;
    c.innerHTML = '';
    for (const b of this.buffs) {
      const label = b.stat === 'damagePct' ? 'DMG' : b.stat === 'soulsPct' ? 'SOULS' : b.stat;
      c.appendChild(el('span', 'buff-chip', `${label} +${b.pct}% · ${Math.ceil(b.remaining)}s`));
    }
  }

  /* ---------------- juice (game feel) ---------------- */

  addTrauma(x) { this.trauma = Math.min(1, this.trauma + x); }
  stopTime(sec) { this.hitStop = Math.max(this.hitStop, sec); }

  decayShake(realDt) {
    if (this.trauma <= 0) return;
    this.trauma = Math.max(0, this.trauma - realDt * 1.7);
    const strength = getSettings().shake;
    const mag = strength * this.trauma * this.trauma * 13;
    if (mag < 0.08) {
      this.refs.combatArea.style.transform = '';
      return;
    }
    const dx = (Math.random() * 2 - 1) * mag;
    const dy = (Math.random() * 2 - 1) * mag;
    const rot = (Math.random() * 2 - 1) * mag * 0.04;
    this.refs.combatArea.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
  }

  spriteCenter() {
    const r = this.refs;
    const rect = r.sprite.getBoundingClientRect();
    const area = r.combatArea.getBoundingClientRect();
    return { x: rect.left - area.left + rect.width / 2, y: rect.top - area.top + rect.height / 2 };
  }

  spawnParticles(x, y, color, count = 8, spread = 90) {
    const area = this.refs.combatArea;
    for (let i = 0; i < count; i++) {
      const p = el('div', 'particle');
      const size = 3 + Math.random() * 5;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.background = color;
      p.style.boxShadow = `0 0 6px ${color}`;
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      area.appendChild(p);
      const ang = Math.random() * Math.PI * 2;
      const dist = 30 + Math.random() * spread;
      const dx = Math.cos(ang) * dist;
      const dy = Math.sin(ang) * dist - 26;
      if (typeof p.animate === 'function') {
        const a = p.animate(
          [{ transform: 'translate(0,0) scale(1)', opacity: 1 },
           { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0 }],
          { duration: 360 + Math.random() * 340, easing: 'cubic-bezier(.1,.7,.3,1)' });
        a.onfinish = () => p.remove();
      } else {
        setTimeout(() => p.remove(), 400);
      }
    }
  }

  /** A wisp of souls flies from the fallen enemy to the souls counter. */
  soulWisp() {
    const r = this.refs;
    if (!r.soulsVal) return;
    const c = this.spriteCenter();
    const area = r.combatArea.getBoundingClientRect();
    const to = r.soulsVal.getBoundingClientRect();
    const w = el('div', 'soul-wisp');
    w.style.left = `${c.x}px`;
    w.style.top = `${c.y}px`;
    r.combatArea.appendChild(w);
    const dx = (to.left - area.left + to.width / 2) - c.x;
    const dy = (to.top - area.top + to.height / 2) - c.y;
    if (typeof w.animate === 'function') {
      const a = w.animate(
        [{ transform: 'translate(0,0) scale(1)', opacity: 0.95 },
         { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(1.25)`, opacity: 1, offset: 0.4 },
         { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0.15 }],
        { duration: 620, easing: 'cubic-bezier(.3,.6,.4,1)' });
      a.onfinish = () => w.remove();
    } else {
      setTimeout(() => w.remove(), 620);
    }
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
    if (getSettings().reduceFlash) return;
    const f = this.refs.flash;
    f.classList.add('on');
    clearTimeout(this._redT);
    this._redT = setTimeout(() => f.classList.remove('on'), 200);
  }

  banner(title, sub) {
    sfx.banner();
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
