// The start menu and the missions of Lyzal Air. The page of Kandu for seaplane trips stands behind it.
export const MISSIONS = [
  ['Training', 'Short runway', 'KingAir350', ['VRMM', 'VRCF'], 120, 'Fly north to Funadhoo and land on its 1,200 m runway. Come in slow with full flaps.'],
  ['Passengers', 'Morning flight to Maamigili', 'ATR72-600', ['VRMM', 'VRMV'], 220, '68 passengers for Ari atoll. Land and stop to let them off.'],
  ['Passengers', 'Resort transfer', 'Dash8-300', ['VRMM', 'VRMD'], 200, 'Guests for the Baa atoll resorts. Fly to Dharavandhoo.'],
  ['Passengers', 'Down south to Gan', 'A320', ['VRMM', 'VRMG'], 420, 'A full A320 to Addu City, the longest runway in the south.'],
  ['Passengers', 'Northern hop', 'ATR42-600', ['VRMH', 'VRMM'], 260, 'From Hanimaadhoo in the far north back to Velana.'],
  ['Passengers', 'Island shuttle', 'Dash8-200', ['VRMK', 'VRMO'], 160, 'From Kadhdhoo across to Kooddoo in Huvadhoo atoll.'],
  ['Cargo', 'Fresh fish to Male', 'ATR72-600', ['VRMK', 'VRMM'], 260, '4.5 tonnes of tuna from Laamu to Velana.'],
  ['Cargo', 'Building supplies', 'Dash8-300', ['VRMM', 'VREI'], 240, 'Cement and tools for a new school in Ifuru.'],
  ['Cargo', 'Big freighter', 'A330-200', ['VRMG', 'VRMM'], 520, '28 tonnes of export cargo from Gan to Velana.'],
  ['Cargo', 'Heavy lift to Gan', 'C-130J', ['VRMM', 'VRMG'], 480, '15 tonnes of building machinery for Addu City in the Hercules.'],
  ['Cargo', 'Supplies for the north', 'C-295', ['VRMM', 'VRMH'], 300, 'Food and medicine for the northern atolls.'],
  ['Medical', 'Medevac from Fuvahmulah', 'Dash8-Amb', ['VRMM', 'VRMR', 'VRMM'], 380, 'Fly to Fuvahmulah, stop to pick up a patient, and bring them back to Velana.'],
  ['Medical', 'Night call to Ifuru', 'Dash8-Amb', ['VRMM', 'VREI', 'VRMM'], 300, 'Pick up the patient at Ifuru and come back to Velana.']
].map(([cat, title, plane, route, pay, brief], i) => ({id: 'm' + i, cat, title, plane, route, pay, brief}));

export function menu({el, btn, root, does, coins, stars}) {
  const css = el('link'); css.rel = 'stylesheet'; css.href = 'lz-menu.css'; document.head.append(css);
  const b = (sign, label, f, c = '') => {const x = btn('go ' + c, '', f); if (sign) x.append(el('b', '', sign)); x.append(label); return x};
  const art = el('div', 'airfield-art', el('div', 'hero-island')), im = el('img', 'hero-plane'); im.src = 'lyzal/menu-aircraft.webp'; im.alt = ''; art.append(im); art.setAttribute('aria-hidden', 'true');
  const purse = el('span', 'utility'), free = b('', 'Free flight', does.free); free.id = 'freeFlight';
  const brand = el('div', 'launch-brand', el('span', 'brand-mark', '\u2708'), el('span', '', 'Lyzal Air', el('span', 'brand-sub', 'MALDIVES FLIGHT SIM')));
  const foot = el('span', '', 'The map, islands, sea and seaplane are from Kandu by apo. '), site = /github\.io$|^127\./.test(location.hostname);
  if (site) {const a = el('a', '', 'Play the classic version'); a.href = 'classic/'; a.style.cssText = 'color:#16707a;font-weight:700'; foot.append('Version 9.0.0. ', a)}
  const shell = el('div', 'launch-shell', el('header', 'launch-top', brand, el('div', 'launch-tools', purse, btn('utility', 'Settings', does.settings))),
    el('div', 'launch-scroll', el('div', 'launch-home', el('section', 'launch-hero', art, el('div', 'hero-copy', el('h1', '', 'Ready for takeoff?'), el('p', '', 'Fly over the Maldives, explore islands and land on water.'))),
      el('section', 'launch-actions', el('h2', '', 'Choose an adventure'), free, b('\u2605', 'Missions', () => list(true)), b('\u224b', 'Seaplane trips', does.sea), b('\u25a4', 'Explore terminal', does.walk), b('\u2708', 'Inspect aircraft', does.inspect)))),
    el('footer', 'launch-footer', foot));
  const box = el('div', '', shell); box.id = 'lzstart'; box.dataset.ui = ''; root.append(box);
  const rows = el('div'), x = btn('x ic', '\u2715', () => list(false)); x.setAttribute('aria-label', 'Close');
  const card = el('div', 'card', x, el('h2', '', 'Missions'), rows), sheet = el('section', 'over lz', card); card.dataset.ui = ''; sheet.style.zIndex = 31; sheet.hidden = true; root.append(sheet);
  const list = v => {sheet.hidden = !v; if (!v) return; rows.replaceChildren(); let c = ''; for (const m of MISSIONS) {if (m.cat !== c) rows.append(el('h3', '', c = m.cat)); const s = stars(m.id), r = btn('lz-m', '', () => {does.mission(m)}); r.append(el('b', '', m.title), el('span', '', m.brief), el('i', '', s ? '\u2605'.repeat(s) + '\u2606'.repeat(3 - s) : m.pay + ' coins')); rows.append(r)} card.scrollTop = 0};
  return {show(v) {box.hidden = !v; if (v) purse.textContent = coins() + ' coins'; else sheet.hidden = true}, list, get open() {return !box.hidden}};
}
