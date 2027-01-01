/* Apex Racing: shop catalog, emoji packs, server-gated admin menu and touch controls.
   Purchases and roles are intentionally server-authoritative. No client-side admin flags. */
(() => {
  const css = document.createElement('style');
  css.textContent = `
    .af-panel{position:fixed;inset:0;z-index:140;background:rgba(2,6,15,.78);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:14px}
    .af-card{width:min(980px,100%);max-height:90vh;overflow:auto;padding:22px}
    .af-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
    .af-item{padding:14px;border:1px solid rgba(255,255,255,.13);border-radius:14px;background:rgba(255,255,255,.055)}
    .af-item h3{margin:5px 0 7px;font-size:15px}.af-item p{color:#aab6c8;font-size:12px;min-height:32px}
    .af-price{color:#fbbf24;font-weight:800;font-size:13px;margin:8px 0}
    #af-emotes{position:fixed;z-index:130;left:50%;bottom:18px;transform:translateX(-50%);width:min(560px,94vw);padding:14px}
    .af-emoji{font-size:27px;min-width:48px;min-height:48px;padding:5px;border-radius:12px}
    #af-touch{position:fixed;z-index:45;inset:auto 0 14px 0;display:none;justify-content:space-between;align-items:end;padding:0 14px;pointer-events:none;touch-action:none}
    #af-touch .cluster{display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(2,52px);gap:5px;pointer-events:auto}
    #af-touch button{border:1px solid rgba(255,255,255,.38);background:rgba(8,15,28,.62);color:white;border-radius:13px;font-size:19px;font-weight:900;touch-action:none;backdrop-filter:blur(5px)}
    #af-touch .actions{display:flex;gap:7px;pointer-events:auto;align-items:end}
    #af-touch .actions button{width:56px;height:56px;font-size:12px}
    @media (pointer:coarse){#af-touch.af-racing{display:flex}}
    @media(max-width:600px){.af-card{padding:14px}.af-grid{grid-template-columns:1fr 1fr}#af-emotes{bottom:120px}}
  `;
  document.head.appendChild(css);
  const catalog = [
    {id:'engine_i4t',cat:'Двигатели',name:'Turbo I4 Stage 2',desc:'Четырёхцилиндровый турбомотор для лёгких машин.',price:4200,icon:'⚙️'},
    {id:'engine_v6t',cat:'Двигатели',name:'V6 Twin-Turbo',desc:'Мощная V-образная шестёрка с двумя турбинами.',price:8900,icon:'🏎️'},
    {id:'engine_v8s',cat:'Двигатели',name:'V8 Supercharged',desc:'Компрессорный V8 с мгновенным откликом.',price:14500,icon:'🔥'},
    {id:'turbo_stage1',cat:'Турбонаддув',name:'Turbo Stage 1',desc:'Базовый комплект турбонаддува.',price:2600,icon:'💨'},
    {id:'turbo_stage2',cat:'Турбонаддув',name:'Twin-Turbo Stage 2',desc:'Две турбины и усиленная система охлаждения.',price:6200,icon:'🌪️'},
    {id:'turbo_race',cat:'Турбонаддув',name:'Race Boost Kit',desc:'Гоночный наддув для максимальной мощности.',price:9800,icon:'🚀'},
    {id:'spoiler_gt',cat:'Аэродинамика',name:'GT Carbon Wing',desc:'Карбоновое антикрыло с регулируемым углом.',price:1800,icon:'🪽'},
    {id:'spoiler_drift',cat:'Аэродинамика',name:'Drift Blade',desc:'Широкий спойлер в стиле дрифт-каров.',price:2400,icon:'🏁'},
    {id:'spoiler_active',cat:'Аэродинамика',name:'Active Aero Pro',desc:'Активное антикрыло для скоростных трасс.',price:7500,icon:'✈️'},
    {id:'wings_track',cat:'Аэродинамика',name:'Track Canards & Wings',desc:'Комплект крыльев и аэродинамических элементов.',price:5100,icon:'🛩️'},
    {id:'emoji_neon',cat:'Паки эмодзи',name:'Neon Pulse',desc:'⚡ 🔥 💜 ✨ 🚀 🏁 — яркий неоновый набор.',price:650,icon:'💜'},
    {id:'emoji_drift',cat:'Паки эмодзи',name:'Drift Legends',desc:'🏎️ 💨 🛞 🏁 😎 🔥 — для дрифта и гонок.',price:650,icon:'🏎️'},
    {id:'emoji_luxe',cat:'Паки эмодзи',name:'Midnight Luxe',desc:'🌙 💎 🖤 🥂 ✨ 👑 — тёмный премиальный стиль.',price:900,icon:'💎'},
    {id:'emoji_cute',cat:'Паки эмодзи',name:'Cute Garage',desc:'🐼 🐸 🐱 💖 🌈 ⭐ — милый набор.',price:500,icon:'🐼'},
    {id:'emoji_meme',cat:'Паки эмодзи',name:'Chaos Mode',desc:'🤡 💀 🗿 🫠 😂 🧨 — мемный набор.',price:750,icon:'💀'},
    {id:'emoji_champ',cat:'Паки эмодзи',name:'Champion Gold',desc:'🏆 🥇 👑 🔥 ⭐ 🚀 — набор победителя.',price:1100,icon:'🏆'},
    {id:'race_number_decal',cat:'Наклейки и ливреи',name:'Race Number Vinyl',desc:'Покупаешь один раз — после этого бесплатно меняешь номер на кузове.',price:1200,icon:'🔢'},
    {id:'livery_cyber',cat:'Наклейки и ливреи',name:'Cyber Circuit',desc:'Киберспортивная графика и неоновые линии.',price:950,icon:'💠'},
    {id:'livery_retro',cat:'Наклейки и ливреи',name:'Retro Racing',desc:'Винтажные гоночные полосы и классические цвета.',price:800,icon:'🏁'},
    {id:'livery_stealth',cat:'Наклейки и ливреи',name:'Stealth Carbon',desc:'Тёмный карбон и минималистичные акценты.',price:1050,icon:'⬛'},
    {id:'livery_sakura',cat:'Наклейки и ливреи',name:'Sakura Drift',desc:'Розовая японская дрифт-ливерея.',price:900,icon:'🌸'},
    {id:'livery_arctic',cat:'Наклейки и ливреи',name:'Arctic Storm',desc:'Ледяная графика в синих и белых оттенках.',price:900,icon:'❄️'},
    {id:'livery_inferno',cat:'Наклейки и ливреи',name:'Inferno Flames',desc:'Огненные гоночные элементы.',price:1000,icon:'🔥'},
    {id:'livery_military',cat:'Наклейки и ливреи',name:'Urban Camo',desc:'Камуфляжная городская раскраска.',price:850,icon:'🪖'},
    {id:'livery_royal',cat:'Наклейки и ливреи',name:'Royal Gold',desc:'Золотые премиальные акценты.',price:1400,icon:'👑'},
    {id:'livery_sponsor',cat:'Наклейки и ливреи',name:'Pro Sponsor Pack',desc:'Пакет наклеек профессиональной гоночной команды.',price:1250,icon:'🏆'},
    {id:'bg_night_city',cat:'Фоны',name:'Neon Downtown',desc:'Ночной городской фон для меню и гаража.',price:1800,icon:'🌃'},
    {id:'bg_mountain',cat:'Фоны',name:'Alpine Pass',desc:'Горный серпантин на закате.',price:1600,icon:'🏔️'},
    {id:'bg_pitlane',cat:'Фоны',name:'Grand Prix Pitlane',desc:'Паддок и боксы гоночной команды.',price:2200,icon:'🏎️'},
    {id:'bg_space',cat:'Фоны',name:'Midnight Space',desc:'Космический фон с планетой и звёздами.',price:2500,icon:'🌌'},
    {id:'founder_omega_bundle',cat:'Суперлимитированные наборы',name:'APEX OMEGA — Founder Bundle',desc:'Единственный суперлимитированный набор: гиперкар APEX OMEGA, эксклюзивная ливрея, комплект наклеек и фон Founder Garage. Один набор на аккаунт.',price:100000,icon:'👑'}
  ];
  const packs = {
    starter:['😀','😎','🔥','🏁','❤️','👍'],
    emoji_neon:['⚡','🔥','💜','✨','🚀','🏁'],
    emoji_drift:['🏎️','💨','🛞','🏁','😎','🔥'],
    emoji_luxe:['🌙','💎','🖤','🥂','✨','👑'],
    emoji_cute:['🐼','🐸','🐱','💖','🌈','⭐'],
    emoji_meme:['🤡','💀','🗿','🫠','😂','🧨'],
    emoji_champ:['🏆','🥇','👑','🔥','⭐','🚀']
  };
  const root=document.createElement('div'); root.id='af-root'; document.body.appendChild(root);
  const touch=document.createElement('div'); touch.id='af-touch';
  touch.innerHTML='<div class="cluster"><button data-key="KeyW" style="grid-column:2">▲</button><button data-key="KeyA" style="grid-column:1;grid-row:2">◀</button><button data-key="KeyS" style="grid-column:2;grid-row:2">▼</button><button data-key="KeyD" style="grid-column:3;grid-row:2">▶</button></div><div class="actions"><button data-key="Space">HAND<br> BRAKE</button><button data-key="ShiftLeft">NITRO</button></div>';
  document.body.appendChild(touch);
  const press=(code,on)=>{try{if(typeof keys!=='undefined')keys[code]=on;}catch(_){}};
  touch.querySelectorAll('[data-key]').forEach(b=>{
    const code=b.dataset.key;
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(code,true);});
    ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,e=>{press(code,false);}));
  });
  const panel=(id,title,body)=>{root.innerHTML='<div class="af-panel" id="'+id+'"><div class="glass af-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px"><h2 class="font-racing" style="margin:0">'+title+'</h2><button class="btn" data-close>✕</button></div>'+body+'</div></div>';root.querySelector('[data-close]').onclick=()=>root.innerHTML='';};
  const api=()=>window.ApexBackend||null;
  const shop=()=>{
    const cats=['Все','Двигатели','Турбонаддув','Аэродинамика','Паки эмодзи','Наклейки и ливреи','Фоны','Суперлимитированные наборы'];
    panel('af-shop','МАГАЗИН APEX RACING','<p style="color:#aab6c8;font-size:13px">Улучшения и косметика. Покупки будут зачисляться на аккаунт после проверки сервером.</p><div id="af-cats" style="display:flex;gap:7px;flex-wrap:wrap;margin:12px 0"></div><div id="af-products" class="af-grid"></div><p style="font-size:11px;color:#94a3b8;margin-top:14px">Покупки пока отключены: сервер магазина ещё не подключён. Локально монеты и предметы не выдаются.</p>');
    const catsEl=root.querySelector('#af-cats'), products=root.querySelector('#af-products');
    let active='Все';
    const draw=()=>{catsEl.innerHTML=cats.map(c=>'<button class="btn '+(active===c?'btn-active':'')+'" data-cat="'+c+'">'+c+'</button>').join('');
      products.innerHTML=catalog.filter(x=>active==='Все'||x.cat===active).map(x=>'<article class="af-item"><div style="font-size:30px">'+x.icon+'</div><h3>'+x.name+'</h3><p>'+x.desc+'</p><div class="af-price">'+x.price.toLocaleString('ru-RU')+' монет</div><button class="btn" style="width:100%" disabled title="Требуется сервер магазина">Купить — скоро</button></article>').join('');
      catsEl.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{active=b.dataset.cat;draw();});
    }; draw();
  };
  const openEmotes=()=>{
    const owned=['starter'];
    const savedPack=window.ApexSessionData&&window.ApexSessionData.activeEmojiPack;
    const available=savedPack&&packs[savedPack]?savedPack:'starter';
    const old=document.getElementById('af-emotes');if(old){old.remove();return;}
    const el=document.createElement('div');el.id='af-emotes';el.className='glass';
    el.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>ЭМОЦИИ</b><span style="font-size:11px;color:#aab6c8">I — закрыть</span></div><div style="display:flex;flex-wrap:wrap;gap:7px">'+packs[available].map(e=>'<button class="btn af-emoji">'+e+'</button>').join('')+'</div><div style="font-size:10px;color:#94a3b8;margin-top:7px">Новые наборы — в магазине. Отправка эмоции в общий чат появится после подключения сервера.</div>';
    document.body.appendChild(el);
    el.querySelectorAll('.af-emoji').forEach(b=>b.onclick=()=>{if(typeof toast==='function')toast('Эмоция: '+b.textContent);});
  };
  const admin=()=>{
    if(!window.ApexSessionData||!['admin','owner'].includes(window.ApexSessionData.role)||window.ApexSessionData.verified!==true)return;
    panel('af-admin','АДМИН-ПАНЕЛЬ','<p>Роль администратора подтверждена сервером.</p><div class="af-grid"><div class="af-item">Игроки и профили</div><div class="af-item">Баны и модерация</div><div class="af-item">Управление серверами</div><div class="af-item">Публикация деталей и наклеек</div></div>');
  };
  window.ApexFeatures={openShop:shop,openEmotes,openAdmin:admin};
  window.addEventListener('keydown',e=>{
    if(e.repeat)return;
    if(e.code==='KeyI'&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();openEmotes();}
    if(e.code==='KeyQ'&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){admin();}
  });
  const updateTouch=()=>{let racing=false;try{racing=Mode==='racing'||Mode==='countdown';}catch(_){}touch.classList.toggle('af-racing',racing);};
  setInterval(updateTouch,350);
  window.addEventListener('blur',()=>touch.querySelectorAll('[data-key]').forEach(b=>press(b.dataset.key,false)));
})();
