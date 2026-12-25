// missions.js - jobs to fly: passengers, cargo, medical evacuation, rescue, training, navigation rings and time trials.
// Each mission: a plane, a start, legs (fly to an airport / place / through rings, then stop or wait), a load, a reward.
// Progress (coins, stars, best times) is saved on this device.
export function initMissions(ctx) {
  const { THREE, scene, store, toast, st, AIRPORTS, places, planes, FLEET, MIN_RWY, B2T, groundAt, begin, state, setLoad, openDoors } = ctx;
  const showCargo = f => ctx.showCargo && ctx.showCargo(f);
  const W2T = (X, Y, h = 0) => new THREE.Vector3(X, h, -Y);
  const apt = name => AIRPORTS().find(a => a.name === name);
  const near = (X, Y, n = 3) => places().filter(p => p.type !== 'harbour').sort((a, b) => Math.hypot(a.X - X, a.Y - Y) - Math.hypot(b.X - X, b.Y - Y)).slice(0, n);

  // ------------------------------------------------------------ the mission list
  // leg kinds: 'goto' (land and stop at an airport), 'water' (land on the water near a place and stop), 'over' (fly low over a place),
  //            'rings' (fly through rings), 'alt' (climb to a height), 'taxi' (taxi to a point), 'wait' (stopped, a few seconds)
  const ring = (X, Y, h, r = 45) => ({ X, Y, h, r });
  const LIST = [
    { id: 't1', cat: 'Training', title: 'First takeoff', plane: 'TwinOtter', start: 'rwy36', reward: 40,
      brief: 'Full throttle, keep straight, pull back gently at about 70 knots and climb to 1,000 ft.', legs: [{ k: 'alt', ft: 1000 }] },
    { id: 't2', cat: 'Training', title: 'Taxi to the runway', plane: 'Dash8-300', start: 'gate', reward: 50,
      brief: 'Release the brakes, use a little throttle and steer to the yellow marker at the start of runway 36. Stay below 25 knots.', legs: [{ k: 'taxi', X: 0, Y: -1336, maxKt: 25 }] },
    { id: 't3', cat: 'Training', title: 'Circuit and landing', plane: 'ATR42-600', start: 'rwy36', reward: 120,
      brief: 'Take off, fly the circuit through the rings and land back on runway 36 at Velana.',
      legs: [{ k: 'rings', rings: [ring(0, 1200, 300), ring(1600, 2600, 450), ring(3000, 0, 450), ring(1600, -3200, 380), ring(0, -4300, 230, 55)] }, { k: 'goto', to: 'Velana' }] },
    { id: 't4', cat: 'Training', title: 'Short runway', plane: 'KingAir350', start: 'rwy36', reward: 120,
      brief: 'Fly north to Funadhoo and land on its 1,200 m runway. Come in slow with full flaps.', legs: [{ k: 'goto', to: 'Funadhoo' }] },
    { id:'t5',cat:'Training',title:'Highland ridge survey',plane:'KingAir350',start:'highland',reward:160,
      brief:'Explore the fictional volcanic island. Stay well above the terrain and pass through the three aerial survey markers.',
      legs:[{k:'rings',rings:[ring(75000,-76600,1100,180),ring(74600,-73700,1150,180),ring(73800,-71000,1150,200)]}] },
    { id:'t6',cat:'Training',title:'Ramp start and taxi',plane:'ATR72-600',start:'cold',reward:90,
      brief:'Start the engines using SWITCHES, release the parking brake, and taxi slowly to the runway holding point.',
      legs:[{k:'taxi',X:0,Y:-1336,maxKt:25}] },
    { id: 'p1', cat: 'Passengers', title: 'Morning flight to Maamigili', plane: 'ATR72-600', start: 'gate', pax: 68, reward: 220,
      brief: '68 passengers for Ari atoll. Fly to Maamigili, land and stop to let them off.', legs: [{ k: 'goto', to: 'Maamigili' }] },
    { id: 'p2', cat: 'Passengers', title: 'Resort transfer', plane: 'Dash8-300', start: 'gate', pax: 50, reward: 200,
      brief: 'Guests for the Baa atoll resorts. Fly to Dharavandhoo.', legs: [{ k: 'goto', to: 'Dharavandhoo' }] },
    { id: 'p3', cat: 'Passengers', title: 'Down south to Gan', plane: 'A320', start: 'gate', pax: 150, reward: 420,
      brief: 'A full A320 to Addu City. Fly to Gan, the longest runway in the south.', legs: [{ k: 'goto', to: 'Gan' }] },
    { id: 'p4', cat: 'Passengers', title: 'Northern hop', plane: 'ATR42-600', start: 'apt:VRMH:apron', pax: 46, reward: 260,
      brief: 'From Hanimaadhoo in the far north back to Velana.', legs: [{ k: 'goto', to: 'Velana' }] },
    { id: 'p5', cat: 'Passengers', title: 'Island shuttle', plane: 'Dash8-200', start: 'apt:VRMK:apron', pax: 37, reward: 160,
      brief: 'From Kadhdhoo across to Kooddoo in Huvadhoo atoll.', legs: [{ k: 'goto', to: 'Kooddoo' }] },
    { id: 'c1', cat: 'Cargo', title: 'Fresh fish to Male', plane: 'ATR72-600', start: 'apt:VRMK:apron', cargo: 4500, reward: 260,
      brief: '4.5 tonnes of tuna from Laamu. The plane is heavy: use more runway and climb gently. Fly to Velana.', legs: [{ k: 'goto', to: 'Velana' }] },
    { id: 'c2', cat: 'Cargo', title: 'Building supplies', plane: 'Dash8-300', start: 'gate', cargo: 3000, reward: 240,
      brief: 'Cement and tools for a new school. Fly 3 tonnes to Ifuru.', legs: [{ k: 'goto', to: 'Ifuru' }] },
    { id: 'c3', cat: 'Cargo', title: 'Big freighter', plane: 'A330-200', start: 'apt:VRMG:apron', cargo: 28000, reward: 520,
      brief: '28 tonnes of export cargo from Gan to Velana. A heavy jet: rotate at about 150 knots.', legs: [{ k: 'goto', to: 'Velana' }] },
    { id: 'c4', cat: 'Cargo', title: 'Heavy lift to Gan', plane: 'A400M', start: 'gate', cargo: 15000, reward: 480,
      brief: '15 tonnes of building machinery for Addu City. Watch the pallets roll in through the rear ramp, then fly the big A400M to Gan.', legs: [{ k: 'goto', to: 'Gan' }] },
    { id: 'c5', cat: 'Cargo', title: 'Supplies for the north', plane: 'Tiltrotor', start: 'gate', cargo: 5000, reward: 300,
      brief: 'Food and medicine for the northern atolls. Lift off with 5 tonnes, tap PLANE and fly to Hanimaadhoo.', legs: [{ k: 'goto', to: 'Hanimaadhoo' }] },
    { id: 'm1', cat: 'Medical', title: 'Medevac from Fuvahmulah', plane: 'Dash8-Amb', start: 'gate', reward: 380, timeMin: 180,
      brief: 'A patient needs hospital care in Male. Fly to Fuvahmulah, stop to pick them up, and bring them back to Velana in 180 minutes.',
      legs: [{ k: 'goto', to: 'Fuvahmulah', pick: 'patient' }, { k: 'goto', to: 'Velana' }] },
    { id: 'm2', cat: 'Medical', title: 'Night call to Ifuru', plane: 'Dash8-Amb', start: 'gate', reward: 300, timeMin: 80,
      brief: 'Fly to Ifuru, pick up the patient and come back to Velana in 80 minutes.', legs: [{ k: 'goto', to: 'Ifuru', pick: 'patient' }, { k: 'goto', to: 'Velana' }] },
    { id: 'r1', cat: 'Rescue', title: 'Boat in trouble', plane: 'TwinOtter', start: 'water', reward: 360, rescue: true,
      brief: 'A fishing boat has broken down in South Male atoll. Find the red marker, land on the water next to it and stop. Then fly back and land at Velana.',
      legs: [{ k: 'water', at: 'southMale' }, { k: 'goto', to: 'Velana', water: true }] },
    { id: 'r2', cat: 'Rescue', title: 'Search patrol', plane: 'KingAir350', start: 'rwy36', reward: 300,
      brief: 'Search for a missing dinghy near Felidhoo atoll: fly low (under 1,000 ft) over the marker, then land at Maamigili.',
      legs: [{ k: 'over', at: 'felidhoo', ft: 1000 }, { k: 'goto', to: 'Maamigili' }] },
    { id: 'r3', cat: 'Rescue', title: 'Coast guard patrol', plane: 'Do228-MPA', start: 'rwy36', reward: 340,
      brief: 'Patrol for the coast guard: fly low (under 1,000 ft) over the missing dinghy near Felidhoo, then check the broken-down boat in South Male atoll, and land back at Velana.',
      legs: [{ k: 'over', at: 'felidhoo', ft: 1000 }, { k: 'over', at: 'southMale', ft: 1000 }, { k: 'goto', to: 'Velana' }] },
    { id: 'n1', cat: 'Challenge', title: 'North Male rings', plane: 'TwinOtter', start: 'rwy36', reward: 200,
      brief: 'Fly through every ring around North Male atoll.', legs: [{ k: 'rings', gen: 'northMale' }] },
    { id: 'n2', cat: 'Challenge', title: 'Ari atoll island hop', plane: 'KingAir350', start: 'apt:VRMV:0', reward: 220,
      brief: 'Follow the rings low over the islands of Ari atoll.', legs: [{ k: 'rings', gen: 'ari' }] },
    { id: 'tt1', cat: 'Time trial', title: 'Velana sprint', plane: 'KingAir350', start: 'rwy36', reward: 150, timed: true,
      brief: 'As fast as you can through the rings and back to a stop on runway 18. Your best time is saved.', legs: [{ k: 'rings', gen: 'sprint' }, { k: 'goto', to: 'Velana' }] },
    { id: 'tt2', cat: 'Time trial', title: 'Atoll racer', plane: 'A320', start: 'rwy36', reward: 250, timed: true,
      brief: 'A long, fast course south past South Male, Felidhoo and Mulaku. Beat your best time.', legs: [{ k: 'rings', gen: 'racer' }] },
  ];
  // places and ring courses that need the world
  function where(tag) {
    const P = places(); const by = n => P.filter(p => p.atoll === n);
    const pick = (n, i = 0) => { const l = by(n).filter(p => p.type === 'resort' || p.type === 'village' || p.type === 'palm'); return l[i % Math.max(1, l.length)] || { X: 0, Y: -6000, name: n }; };
    if (tag === 'southMale') { const p = pick('South Male', 1); return { X: p.X + 350, Y: p.Y + 250, name: 'Broken-down boat near ' + p.name }; }
    if (tag === 'felidhoo') { const p = pick('Felidhoo', 2); return { X: p.X - 500, Y: p.Y + 300, name: 'Missing dinghy' }; }
    return { X: 0, Y: 0, name: tag };
  }
  function course(gen) {
    const P = places();
    const along = (atoll, h, r) => { const l = P.filter(p => p.atoll === atoll && p.type !== 'harbour'); if (!l.length) return [];
      const c = l.reduce((s, p) => [s[0] + p.X, s[1] + p.Y], [0, 0]).map(v => v / l.length);
      l.sort((a, b) => Math.atan2(a.Y - c[1], a.X - c[0]) - Math.atan2(b.Y - c[1], b.X - c[0]));
      const pts = l.filter((_, i) => i % Math.max(1, Math.floor(l.length / 8)) === 0).slice(0, 9);
      const s0 = pts.reduce((b, p, i) => Math.hypot(p.X, p.Y) < Math.hypot(pts[b].X, pts[b].Y) ? i : b, 0);   // start with the one nearest Velana
      return pts.slice(s0).concat(pts.slice(0, s0)).map(p => ring(p.X, p.Y, h, r)); };
    if (gen === 'northMale') return along('North Male', 260, 50);
    if (gen === 'ari') return along('Ari', 160, 50);
    if (gen === 'sprint') return [ring(0, 2500, 250), ring(2500, 5200, 300), ring(5200, 2600, 300), ring(4200, -2500, 300), ring(1400, -4800, 250), ring(0, 3200, 200, 55)];
    if (gen === 'racer') { const sm = P.filter(p => p.atoll === 'South Male')[0], fe = P.filter(p => p.atoll === 'Felidhoo')[0], mu = P.filter(p => p.atoll === 'Mulaku')[0];
      return [ring(0, 3000, 500, 80), ...(sm ? [ring(sm.X, sm.Y, 600, 80)] : []), ...(fe ? [ring(fe.X, fe.Y, 700, 80)] : []), ...(mu ? [ring(mu.X, mu.Y, 600, 80)] : []), ring(2000, -16000, 500, 80), ring(0, -3500, 300, 80)]; }
    return [];
  }

  // ------------------------------------------------------------ saved progress
  const prog = Object.assign({ coins: 0, done: {} }, store.get('missions', {}));
  const save = () => store.set('missions', prog);

  // ------------------------------------------------------------ 3D markers: rings, a light beam over the target, a boat
  const ringGeo = new THREE.TorusGeometry(1, 0.1, 8, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
  const ringNext = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 1400, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  beam.visible = false; scene.add(beam);
  const boat = new THREE.Group();
  { const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#d7141f', roughness: 0.6 })); hull.position.y = 0.4;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 2.6), new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.7 })); cab.position.set(0, 1.6, -0.8);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 1.4), new THREE.MeshBasicMaterial({ color: '#ff8c1a' })); flag.position.set(0, 3.4, 1.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3), new THREE.MeshStandardMaterial({ color: '#333' })); mast.position.set(0, 2.4, 1.5);
    boat.add(hull, cab, flag, mast); boat.visible = false; scene.add(boat); }
  let ringObjs = [];

  // ------------------------------------------------------------ passengers you can see in the cabin
  const people = new Map();
  function seatPeople(P, n) {
    let g = people.get(P);
    if (!g) {
      const seats = P.seats.filter(s => !s.pilot), N = seats.length;
      const body = new THREE.CapsuleGeometry(0.19, 0.38, 3, 8); body.translate(0, 0.36, 0.06);
      const head = new THREE.SphereGeometry(0.115, 10, 8); head.translate(0, 0.86, 0.02);
      const shirt = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: 0.85 }), N), face = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.7 }), N);
      const SH = ['#e8202a', '#1f86d6', '#ffd23f', '#0b8a5f', '#ff8c1a', '#7b3fbf', '#f4f6f8', '#14306e', '#ff6fb1'], SK = ['#f1c9a5', '#d9a77c', '#a8714a', '#7a4a2c', '#e8bc96'];
      const m = new THREE.Matrix4(), c = new THREE.Color();
      seats.forEach((s, i) => { m.makeTranslation(s.p.x, s.p.y, s.p.z); shirt.setMatrixAt(i, m); face.setMatrixAt(i, m); shirt.setColorAt(i, c.set(SH[(i * 7) % SH.length])); face.setColorAt(i, c.set(SK[(i * 3) % SK.length])); });
      g = { shirt, face, N, order: seats.map((_, i) => i).sort((a, b) => Math.sin(a * 91.7) - Math.sin(b * 91.7)) };
      for (const im of [shirt, face]) { im.frustumCulled = false; P.root.add(im); }
      people.set(P, g);
    }
    const k = Math.min(g.N, n); g.shirt.count = k; g.face.count = k;   // the first k of a shuffled order sit down
    if (k) { const m = new THREE.Matrix4(); const seats = P.seats.filter(s => !s.pilot);
      g.order.slice(0, k).forEach((si, i) => { m.makeTranslation(seats[si].p.x, seats[si].p.y, seats[si].p.z); g.shirt.setMatrixAt(i, m); g.face.setMatrixAt(i, m); });
      g.shirt.instanceMatrix.needsUpdate = g.face.instanceMatrix.needsUpdate = true; }
  }

  // ------------------------------------------------------------ UI: mission board, in-flight card, results
  const css = document.createElement('style');
  css.textContent = `
#mBoard{position:fixed;inset:0;z-index:25;background:rgba(6,22,34,.94);color:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:max(14px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) 40px max(16px,env(safe-area-inset-left));font-family:"Barlow Condensed",sans-serif}
#mBoard[hidden],#mHud[hidden],#mRes[hidden]{display:none}
#mBoard .top{display:flex;align-items:center;gap:12px;margin-bottom:8px}
#mBoard h1{font:700 32px "Barlow Condensed";margin:0}
#mBoard .coins{font:700 22px "Barlow Condensed";background:rgba(255,210,63,.18);color:#ffd23f;border-radius:12px;padding:6px 12px}
#mBoard .sp{flex:1}
#mBoard button{background:rgba(255,255,255,.12);color:#fff;border:0;border-radius:12px;min-height:44px;padding:0 14px;font:700 17px "Barlow Condensed"}
#mBoard .close{background:#e2624c}
#mBoard h2{font:700 22px "Barlow Condensed";margin:18px 0 8px;opacity:.85}
#mBoard .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}
#mBoard .card{background:rgba(255,255,255,.08);border-radius:16px;padding:12px;text-align:left;min-height:0;display:flex;flex-direction:column;gap:4px}
#mBoard .card b{font-size:21px}
#mBoard .card small{font:500 15px "Barlow Condensed";opacity:.8;line-height:1.25}
#mBoard .card .row{display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:16px}
#mBoard .card .stars{color:#ffd23f;font-size:19px;letter-spacing:2px}
#mBoard .card:disabled{opacity:.45}
#mHud{position:fixed;left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 62px);z-index:6;background:rgba(8,26,40,.78);color:#fff;border-radius:14px;padding:8px 12px;max-width:min(330px,38vw);font-family:"Barlow Condensed",sans-serif;pointer-events:auto}
#mHud b{font-size:18px;display:block}
#mHud span{font-size:16px;opacity:.9;display:block;line-height:1.2}
#mHud .bar{height:7px;background:rgba(255,255,255,.18);border-radius:4px;margin-top:6px;overflow:hidden}
#mHud .bar i{display:block;height:100%;width:0;background:#ffd23f}
#mHud .x{position:absolute;right:6px;top:4px;background:none;border:0;color:#fff;opacity:.6;font-size:18px;min-height:0;padding:2px 6px}
#mRes{position:fixed;inset:0;z-index:26;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font-family:"Barlow Condensed",sans-serif}
#mRes>div{background:#0f2a3a;color:#fff;border-radius:20px;padding:20px 24px;width:min(460px,92vw);text-align:center}
#mRes h1{font:700 32px "Barlow Condensed";margin:0 0 4px}
#mRes .stars{font-size:46px;color:#ffd23f;letter-spacing:6px}
#mRes p{font-size:18px;margin:6px 0}
#mRes .row{display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap}
#mRes button{background:rgba(255,255,255,.12);color:#fff;border:0;border-radius:12px;min-height:46px;padding:0 16px;font:700 18px "Barlow Condensed"}
#mRes .go{background:#e2624c}`;
  document.head.appendChild(css);
  const board = document.createElement('div'); board.id = 'mBoard'; board.hidden = true; document.body.appendChild(board);
  const hudEl = document.createElement('div'); hudEl.id = 'mHud'; hudEl.hidden = true; hudEl.innerHTML = '<button class="x" id="mQuit" title="Stop mission">&times;</button><b id="mTitle"></b><span id="mObj"></span><span id="mSub"></span><div class="bar"><i id="mBar"></i></div>'; document.body.appendChild(hudEl);
  const res = document.createElement('div'); res.id = 'mRes'; res.hidden = true; document.body.appendChild(res);
  const $ = id => document.getElementById(id);
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function renderBoard() {
    const cats = [...new Set(LIST.map(m => m.cat))];
    board.innerHTML = `<div class="top"><h1>Missions</h1><span class="coins">&#x1FA99; ${prog.coins} coins</span><span class="sp"></span><button id="mRandom">Random job</button><button class="close" id="mClose">Close</button></div>` +
      cats.map(c => `<h2>${c}</h2><div class="grid">${LIST.filter(m => m.cat === c).map(m => {
        const d = prog.done[m.id], f = FLEET[m.plane];
        const from = m.start === 'gate' || m.start.startsWith('rwy') || m.start === 'water' ? 'Velana' : (AIRPORTS().find(a => a.icao === m.start.split(':')[1]) || {}).name || '';
        const to = m.legs.filter(l => l.to).map(l => l.to).pop();
        return `<button class="card" data-m="${m.id}"><b>${m.title}</b><small>${m.brief}</small>
          <div class="row"><span>${f ? f.label : m.plane}${m.pax ? ' · ' + m.pax + ' passengers' : ''}${m.cargo ? ' · ' + (m.cargo / 1000) + ' t cargo' : ''}</span></div>
          <div class="row"><span>${from}${to && to !== from ? ' → ' + to : ''}</span><span>&#x1FA99; ${m.reward}</span></div>
          <div class="row"><span class="stars">${d ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : '☆☆☆'}</span><span>${d && d.best ? 'Best ' + fmtT(d.best) : ''}</span></div></button>`; }).join('')}</div>`).join('');
    $('mClose').onclick = () => board.hidden = true;
    $('mRandom').onclick = () => start(randomJob());
    board.querySelectorAll('[data-m]').forEach(b => b.onclick = () => start(LIST.find(m => m.id === b.dataset.m)));
  }
  function randomJob() {
    const ids = Object.keys(FLEET).filter(id => !FLEET[id].sea || true), id = ids[Math.floor(Math.random() * ids.length)];
    const ok = AIRPORTS().filter(a => a.len >= (MIN_RWY[id] || 0)); if (ok.length < 2) return LIST[0];
    const A = ok[Math.floor(Math.random() * ok.length)]; let B = A; while (B === A) B = ok[Math.floor(Math.random() * ok.length)];
    const km = Math.hypot(A.X - B.X, A.Y - B.Y) / 1000, seats = planes[id] ? planes[id].seats.filter(s => !s.pilot).length : 40;
    const cargo = Math.random() < 0.35, pax = cargo ? 0 : Math.max(4, Math.round(seats * (0.5 + Math.random() * 0.5)));
    return { id: 'rnd', cat: 'Random', title: (cargo ? 'Cargo to ' : 'Passengers to ') + B.name, plane: id, start: A.icao === 'VRMM' ? 'gate' : `apt:${A.icao}:apron`, pax, cargo: cargo ? Math.round((FLEET[id].m * 0.12) / 100) * 100 : 0,
      reward: Math.round(80 + km * 9), brief: `${cargo ? 'Cargo' : pax + ' passengers'} from ${A.name} to ${B.name}, ${km.toFixed(0)} km.`, legs: [{ k: 'goto', to: B.name }] };
  }

  // ------------------------------------------------------------ running a mission
  let M = null;   // { def, leg, legT, t, phase, td: [], marks, waitT, load }
  function start(def) {
    board.hidden = true; res.hidden = true;
    const legs = def.legs.map(l => Object.assign({}, l, l.at ? { place: where(l.at) } : {}, l.gen ? { rings: course(l.gen) } : {}));
    M = { def, legs, leg: 0, t: 0, td: [], waitT: 0, phase: 'brief', aboard: 0 };
    begin(def.plane, def.start).then(() => {
      const P = planes[def.plane];
      setLoad(0); if (P) seatPeople(P, 0);
      if (def.pax || def.cargo) { M.phase = 'load'; M.waitT = def.pax ? Math.min(14, 4 + def.pax / 12) : 9; openDoors(true); }
      else M.phase = 'fly';
      buildLeg(); hudEl.hidden = false; toast(def.title + '\n' + def.brief, 4200);
    });
  }
  function buildLeg() {
    ringObjs.forEach(r => scene.remove(r)); ringObjs = []; beam.visible = false; boat.visible = false;
    const L = M.legs[M.leg]; if (!L) return;
    st.navTarget = L.to || null;   // the top bar shows the distance to it
    if (L.k === 'rings') {
      L.next = 0;
      L.rings.forEach((r, i) => {
        const nx = L.rings[i + 1] || L.rings[i - 1] || r, dirx = (L.rings[i + 1] ? nx.X - r.X : r.X - nx.X), diry = (L.rings[i + 1] ? nx.Y - r.Y : r.Y - nx.Y);
        const m = new THREE.Mesh(ringGeo, i === 0 ? ringNext : ringMat); const g = groundAt(...(p => [p.x, p.z])(W2T(r.X, r.Y))).y;
        m.position.copy(W2T(r.X, r.Y, Math.max(g, -1.8) + r.h));   // ring heights are metres above the ground or sea
        m.scale.setScalar(r.r);
        m.rotation.y = Math.atan2(dirx, diry); m.userData.dir = new THREE.Vector3(dirx, 0, -diry).normalize(); scene.add(m); ringObjs.push(m);
      });
    } else {
      const T = target(L); if (T) { beam.position.copy(W2T(T.X, T.Y, 700)); beam.visible = true; beam.scale.set(T.big ? 3 : 1, 1, T.big ? 3 : 1); }
      if (L.k === 'water' || L.k === 'over') { const p = L.place; boat.position.copy(W2T(p.X, p.Y, -1.78)); boat.rotation.y = 0.7; boat.visible = true; }
    }
  }
  function target(L) {
    if (!L) return null;
    if (L.to) { const a = apt(L.to); return a ? { X: a.X, Y: a.Y, name: a.name, big: true, R: (a.len || 2000) / 2 + 900 } : null; }
    if (L.place) return { X: L.place.X, Y: L.place.Y, name: L.place.name, R: L.k === 'water' ? 450 : 600 };
    if (L.k === 'taxi') return { X: L.X, Y: L.Y, name: 'runway 36', R: 40 };
    return null;
  }
  function objective(L) {
    if (!L) return '';
    const S = state();
    if (M.phase === 'load') return M.def.pax ? `Boarding: ${M.aboard} of ${M.def.pax} passengers` : `Loading cargo: ${Math.round(M.aboard / 1000 * 10) / 10} of ${M.def.cargo / 1000} t`;
    if (M.phase === 'unload') return M.def.pax ? 'Passengers getting off…' : M.legs[M.leg] && M.legs[M.leg].pick ? 'Patient coming aboard…' : 'Unloading…';
    if (L.k === 'alt') return `Climb to ${L.ft} ft (now ${Math.round(S.agl * 3.28)} ft)`;
    if (L.k === 'taxi') return `Taxi to the yellow marker (${Math.round(dist(S, L))} m), under ${L.maxKt} kt`;
    if (L.k === 'rings') return `Rings: ${L.next} of ${L.rings.length}`;
    const T = target(L); const km = (dist(S, T) / 1000).toFixed(1);
    if (L.k === 'goto') return `${L.pick ? 'Fly to' : 'Land at'} ${T.name}: ${km} km${L.pick ? ', stop to pick up the ' + L.pick : ', then stop'}`;
    if (L.k === 'water') return `Land on the water by the red boat: ${km} km`;
    if (L.k === 'over') return `Fly low over the marker: ${km} km (below ${L.ft} ft)`;
    return '';
  }
  const dist = (S, T) => Math.hypot(S.X - T.X, S.Y - T.Y);
  function update(dt) {   // game seconds, the same clock the plane flies on
    if (!M) return;
    const S = state(); if (!S.flying && M.phase !== 'done') { hudEl.hidden = true; return; }
    hudEl.hidden = M.phase === 'done';
    if (M.phase === 'fly' || M.phase === 'unload') M.t += dt;
    const L = M.legs[M.leg];
    // loading and unloading
    if (M.phase === 'load') {
      M.waitT -= dt; const total = M.def.pax || M.def.cargo, k = Math.max(0, Math.min(1, 1 - M.waitT / (M.def.pax ? Math.min(14, 4 + M.def.pax / 12) : 9)));
      M.aboard = Math.round(total * k); const P = planes[M.def.plane];
      if (M.def.pax && P) seatPeople(P, M.aboard);
      setLoad((M.def.pax ? M.aboard * 90 : M.aboard)); if (M.def.cargo) showCargo(M.aboard / M.def.cargo);
      if (M.waitT <= 0) { M.phase = 'fly'; openDoors(false); toast('All aboard! Doors closed.\n' + objective(L), 2400); }
    } else if (M.phase === 'unload') {
      M.waitT -= dt; const k = Math.max(0, M.waitT / 7);
      if (L && L.pick) { /* patient boarding */ }
      else if (M.def.pax) { const P = planes[M.def.plane]; if (P) seatPeople(P, Math.round(M.def.pax * k)); setLoad(M.def.pax * k * 90); }
      else if (M.def.cargo) { setLoad(M.def.cargo * k); showCargo(k); }
      if (M.waitT <= 0) { openDoors(false); M.phase = 'fly'; nextLeg(); }
    } else if (M.phase === 'fly' && L) {
      const stopped = S.ground && S.speedKt < 2.5;
      if (L.k === 'alt' && S.agl * 3.28 >= L.ft) nextLeg();
      else if (L.k === 'taxi') { if (S.speedKt > L.maxKt + 3 && !M.warned) { M.warned = true; toast('Too fast for taxiing! Slow down', 1600); } if (dist(S, L) < 35 && stopped) nextLeg(); }
      else if (L.k === 'rings') {
        const r = ringObjs[L.next];
        if (r) { const d = S.pos.clone().sub(r.position), along = d.dot(r.userData.dir), side = d.clone().addScaledVector(r.userData.dir, -along).length();
          if (Math.abs(along) < Math.max(8, S.speed * dt * 1.5 + 2) && side < r.scale.x * 1.15) {
            r.visible = false; L.next++; if (ringObjs[L.next]) ringObjs[L.next].material = ringNext; ctx.sound && ctx.sound('ring');
            if (L.next >= L.rings.length) { toast('All rings!', 1200); nextLeg(); } else toast(`Ring ${L.next} of ${L.rings.length}`, 700);
          } }
      } else if (L.k === 'over') { const T = target(L); if (dist(S, T) < 450 && S.agl * 3.28 < L.ft && !S.ground) { toast('Found it! Rescue boats are on the way.', 2000); nextLeg(); } }
      else if (L.k === 'water') { const T = target(L); if (stopped && S.water && dist(S, T) < T.R) { M.phase = 'unload'; M.waitT = 7; toast('Rescuers helping the fishermen aboard…', 2400); } }
      else if (L.k === 'goto') { const T = target(L);
        if (stopped && dist(S, T) < T.R && (S.water ? !!L.water || true : true)) { M.phase = 'unload'; M.waitT = 7; openDoors(true); toast(L.pick ? 'Stopped. The ' + L.pick + ' is coming aboard…' : 'Arrived at ' + T.name + '!', 2000); } }
    }
    // time limit
    if (M.def.timeMin && M.phase !== 'done' && M.t > M.def.timeMin * 60) { fail('Out of time'); return; }
    // the card
    $('mTitle').textContent = M.def.title; $('mObj').textContent = objective(M.legs[M.leg]);
    $('mSub').textContent = (M.def.timeMin ? `Time left ${fmtT(Math.max(0, M.def.timeMin * 60 - M.t))}` : M.def.timed ? `Time ${fmtT(M.t)}` : '') + (M.legs.length > 1 ? `  ·  Step ${Math.min(M.leg + 1, M.legs.length)} of ${M.legs.length}` : '');
    const L2 = M.legs[M.leg];
    $('mBar').style.width = (M.phase === 'load' ? (M.aboard / (M.def.pax || M.def.cargo || 1)) * 100 : L2 && L2.k === 'rings' ? L2.next / L2.rings.length * 100 : (M.leg / M.legs.length) * 100) + '%';
    // rings shimmer
    for (const r of ringObjs) if (r.visible) r.rotation.z += dt * 0.6;
  }
  function nextLeg() {
    M.leg++; M.warned = false;
    if (M.leg >= M.legs.length) return finish();
    buildLeg(); toast(objective(M.legs[M.leg]), 2400);
  }
  function stars() {
    const td = M.td.filter(v => v !== null); if (!td.length) return 3;
    const worst = Math.min(...td);   // m/s, negative
    return worst > -1.6 ? 3 : worst > -2.6 ? 2 : 1;
  }
  function finish() {
    const def = M.def; M.phase = 'done'; buildLegClear();
    let st_ = stars(); if (def.timeMin) st_ = Math.min(3, st_ + (M.t < def.timeMin * 45 ? 0 : -1)); st_ = Math.max(1, st_);
    const bonus = Math.round(def.reward * (st_ - 1) * 0.25), earned = def.reward + bonus;
    prog.coins += earned; const d = prog.done[def.id] || { stars: 0 };
    const newBest = def.timed && (!d.best || M.t < d.best);
    if (def.id !== 'rnd') { prog.done[def.id] = { stars: Math.max(d.stars, st_), best: def.timed ? (newBest ? M.t : d.best) : d.best }; }
    save(); setLoad(0); showCargo(0); const P = planes[def.plane]; if (P) seatPeople(P, 0);
    const td = M.td.length ? Math.round(Math.min(...M.td) * 196.85) : null;
    res.innerHTML = `<div><h1>Mission complete!</h1><div class="stars">${'★'.repeat(st_)}${'☆'.repeat(3 - st_)}</div>
      <p>${def.title}</p><p>Time ${fmtT(M.t)}${newBest ? ' — new best time!' : ''}</p>${td !== null ? `<p>Landing ${td} ft/min${td > -300 ? ' (butter!)' : td > -500 ? ' (good)' : ' (firm)'}</p>` : ''}
      <p style="color:#ffd23f;font-size:24px">+ ${earned} coins${bonus ? ' (landing bonus ' + bonus + ')' : ''}</p>
      <div class="row"><button class="go" id="rBoard">More missions</button><button id="rFree">Keep flying</button></div></div>`;
    res.hidden = false; hudEl.hidden = true;
    $('rBoard').onclick = () => { res.hidden = true; renderBoard(); board.hidden = false; M = null; };
    $('rFree').onclick = () => { res.hidden = true; M = null; };
  }
  function buildLegClear() { ringObjs.forEach(r => scene.remove(r)); ringObjs = []; beam.visible = false; boat.visible = false; }
  function fail(why) {
    if (!M) return; const def = M.def; M.phase = 'done'; buildLegClear(); setLoad(0); showCargo(0);
    res.innerHTML = `<div><h1>Mission failed</h1><p>${why}</p><p>${def.title}</p><div class="row"><button class="go" id="rRetry">Try again</button><button id="rBoard">Missions</button><button id="rFree">Keep flying</button></div></div>`;
    res.hidden = false; hudEl.hidden = true;
    $('rRetry').onclick = () => start(def); $('rBoard').onclick = () => { res.hidden = true; renderBoard(); board.hidden = false; M = null; }; $('rFree').onclick = () => { res.hidden = true; M = null; };
  }
  $('mQuit').onclick = () => { if (!M) return; buildLegClear(); setLoad(0); showCargo(0); const P = planes[M.def.plane]; if (P) seatPeople(P, 0); M = null; hudEl.hidden = true; toast('Mission stopped', 1200); };
  function event(kind, data) {
    if (!M || M.phase === 'done') return;
    if (kind === 'touchdown') M.td.push(data.vy);
    if (kind === 'crash') setTimeout(() => fail(data && data.msg ? data.msg : 'Crashed'), 400);
  }
  function marks() {
    if (!M || M.phase === 'done') return [];
    const L = M.legs[M.leg]; if (!L) return [];
    if (L.k === 'rings') return L.rings.slice(L.next, L.next + 1).map(r => ({ X: r.X, Y: r.Y, label: 'Ring', color: '#ffd23f' }));
    const T = target(L); return T ? [{ X: T.X, Y: T.Y, label: T.name, color: L.k === 'water' || L.k === 'over' ? '#ff3b3b' : '#ff7a2f' }] : [];
  }
  return { get M() { return M; }, open() { renderBoard(); board.hidden = false; }, update, event, marks, get active() { return !!M && M.phase !== 'done'; }, list: LIST, progress: prog };
}
