// Row–column switch scanning.
//
// Children with cerebral palsy or other motor disabilities often cannot point
// at a small target. With scanning on, Kaho highlights one group of buttons
// at a time; one press (Space, Enter, a Bluetooth switch that types a key, or a
// tap anywhere on the screen) opens the group, a second press picks the item.

export function createScanner({ getGroups, onSelect, isExempt }) {
  let on = false;
  let level = 'groups';
  let groups = [];
  let gi = -1;
  let ii = -1;
  let items = [];
  let timer = null;
  let interval = 1600;
  let passes = 0;

  const clear = () => {
    document.querySelectorAll('.scan-group, .scan-item').forEach((el) => el.classList.remove('scan-group', 'scan-item'));
  };

  const paint = () => {
    clear();
    if (level === 'groups') {
      const g = groups[gi];
      if (!g) return;
      g.forEach((el) => el.classList.add('scan-group'));
      g[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      const el = items[ii];
      if (!el) return;
      el.classList.add('scan-item');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const step = () => {
    if (level === 'groups') {
      groups = getGroups().filter((g) => g.length);
      if (!groups.length) return;
      gi = (gi + 1) % groups.length;
    } else {
      ii += 1;
      if (ii >= items.length) {
        ii = 0;
        passes += 1;
        if (passes >= 2) {
          level = 'groups';
          passes = 0;
          gi = -1;
          step();
          return;
        }
      }
    }
    paint();
  };

  const restart = () => {
    clearInterval(timer);
    if (!on) return;
    timer = setInterval(step, interval);
  };

  const press = () => {
    if (!on) return;
    if (level === 'groups') {
      const g = groups[gi];
      if (!g) return;
      if (g.length === 1) {
        onSelect(g[0]);
        gi = -1;
      } else {
        level = 'items';
        items = g;
        ii = 0;
        passes = 0;
      }
    } else {
      const el = items[ii];
      level = 'groups';
      gi = -1;
      if (el) onSelect(el);
    }
    paint();
    restart();
  };

  const onKey = (e) => {
    if (!on) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) press();
    }
    if (e.key === 'Escape') api.set(false);
  };

  const onPointer = (e) => {
    if (!on || isExempt(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    press();
  };
  const swallow = (e) => {
    if (on && !isExempt(e.target)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('click', swallow, true);

  const api = {
    get on() { return on; },
    set(v, speedSec) {
      if (speedSec) interval = Math.round(speedSec * 1000);
      on = !!v;
      level = 'groups';
      gi = -1;
      clear();
      if (on) { step(); restart(); } else clearInterval(timer);
    },
    speed(sec) { interval = Math.round(sec * 1000); restart(); },
    refresh() { if (on && level === 'groups') { gi = -1; step(); restart(); } },
  };
  return api;
}
