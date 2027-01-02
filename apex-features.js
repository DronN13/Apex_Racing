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
    {id:'founder_omega_bundle',cat:'Наборы',name:'APEX OMEGA — Founder Bundle',desc:'Большой комплект: гиперкар APEX OMEGA, эксклюзивная ливрея, комплект наклеек и фон Founder Garage. Один набор на аккаунт.',price:100000,icon:'👑'}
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
  const shop=()=>{if(window.ApexShop)window.ApexShop.open();else if(typeof toast==='function')toast('Магазин загружается.');};
  const openEmotes=()=>{
    if(!Array.isArray(window.ApexSessionData?.inventory)&&window.ApexShop){window.ApexShop.refreshInventory().then(()=>{if(Array.isArray(window.ApexSessionData?.inventory))openEmotes();else if(typeof toast==='function')toast('Не удалось загрузить наборы эмоций.');});return;}
    const old=document.getElementById('af-emotes');if(old){old.remove();return;}
    const inventory=window.ApexSessionData?.inventory||[];
    const ownedPacks=Object.keys(packs).filter(k=>k==='starter'||inventory.includes(k));
    let savedPack='starter';try{savedPack=localStorage.getItem('apex_active_emoji_pack')||'starter';}catch(_){}
    let available=ownedPacks.includes(savedPack)?savedPack:'starter';
    const el=document.createElement('div');el.id='af-emotes';el.className='glass';
    document.body.appendChild(el);
    const render=()=>{
      el.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>ЭМОЦИИ</b><button class="btn" id="af-emote-close" style="padding:4px 9px">✕</button></div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:9px">'+ownedPacks.map(k=>'<button class="btn '+(k===available?'btn-active':'')+'" data-pack="'+k+'" style="font-size:11px;padding:6px 8px">'+({starter:'Старт',emoji_neon:'Neon',emoji_drift:'Drift',emoji_luxe:'Luxe',emoji_cute:'Cute',emoji_meme:'Chaos',emoji_champ:'Champion'}[k]||k)+'</button>').join('')+'</div><div style="display:flex;flex-wrap:wrap;gap:7px">'+packs[available].map(e=>'<button class="btn af-emoji">'+e+'</button>').join('')+'</div><button class="btn btn-primary" id="af-emote-shop" style="width:100%;margin-top:9px">🛒 МАГАЗИН НАБОРОВ ЭМОЦИЙ</button>';
      el.querySelector('#af-emote-close').onclick=()=>el.remove();
      el.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>{available=b.dataset.pack;try{localStorage.setItem('apex_active_emoji_pack',available);}catch(_){}render();});
      el.querySelectorAll('.af-emoji').forEach(b=>b.onclick=()=>{if(typeof toast==='function')toast('Эмоция: '+b.textContent);});
      el.querySelector('#af-emote-shop').onclick=()=>{el.remove();if(window.ApexShop)window.ApexShop.open();};
    };
    render();
  };
  const admin=()=>{
    if(!window.ApexSessionData||!['admin','owner'].includes(window.ApexSessionData.role)||window.ApexSessionData.verified!==true)return;
    panel('af-admin','АДМИН-ПАНЕЛЬ','<p>Роль администратора подтверждена сервером.</p><div class="af-grid"><div class="af-item"><h3>👥 Игроки и профили</h3><p>Список игроков, выдача монет и подарков.</p><button class="btn btn-primary" style="width:100%" onclick="ApexFeatures.openPlayers()">ОТКРЫТЬ ИГРОКОВ</button></div><div class="af-item">Баны и модерация</div><div class="af-item">Управление серверами</div><div class="af-item"><h3>🧩 Свои детали и наклейки</h3><p>Загрузка уникальных наклеек, моделей деталей и украшений. Публикация доступна только администратору.</p><button class="btn btn-primary" style="width:100%" onclick="ApexFeatures.openAssets()">ОТКРЫТЬ БИБЛИОТЕКУ</button></div><div class="af-item" style="border-color:rgba(250,204,21,.55);background:rgba(120,83,9,.12)"><h3>🧪 ТЕСТОВЫЙ РЕЖИМ</h3><p>Войти как обычный игрок без прав администратора. Аккаунт существует только в памяти браузера и не создаётся на сервере.</p><button class="btn btn-primary" style="width:100%" onclick="ApexTestMode.start()">ЗАПУСТИТЬ ТЕСТ</button></div></div>');
  };
  const adminRequest=async(action,payload={})=>{
    const {data:{session}}=await apexSupabase.auth.getSession();
    if(!session)throw new Error('Сначала войди в аккаунт.');
    const res=await fetch(SUPABASE_URL+'/functions/v1/apex-admin',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+session.access_token},body:JSON.stringify({action,...payload})});
    const data=await res.json();if(!res.ok)throw new Error(data.error||'Ошибка админ-панели.');return data;
  };
  const openAssets=async()=>{
    if(window.ApexSessionData?.verified!==true||!['admin','owner'].includes(window.ApexSessionData.role)){toast('Загружать и изменять игровые файлы может только администратор.');return;}
    const prev=document.getElementById('af-assets-modal');if(prev)prev.remove();
    const modal=document.createElement('div');modal.id='af-assets-modal';modal.className='af-panel';
    modal.innerHTML='<div class="glass af-card" style="max-width:900px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="font-racing">БИБЛИОТЕКА APEX</h2><button class="btn" id="af-assets-close">✕</button></div><p style="font-size:12px;color:#aab6c8">Только администратор может добавлять, публиковать и удалять уникальные игровые файлы.</p><div class="glass" style="padding:12px;margin:12px 0"><label class="field-label">Тип файла</label><select id="af-asset-type"><option value="stickers">Уникальная наклейка (PNG / JPG / WebP)</option><option value="parts">3D-деталь или украшение (GLB / GLTF)</option></select><label class="field-label">Файл</label><input id="af-asset-file" type="file" accept=".png,.jpg,.jpeg,.webp,.glb,.gltf,model/gltf-binary,model/gltf+json" style="width:100%;user-select:text"><button class="btn btn-primary" id="af-asset-upload" style="width:100%;margin-top:10px">ЗАГРУЗИТЬ И ОПУБЛИКОВАТЬ</button><div id="af-asset-status" style="font-size:11px;color:#aab6c8;margin-top:8px"></div></div><h3>Опубликованные и черновые файлы</h3><div id="af-asset-list" style="display:grid;gap:8px"></div></div>';
    document.body.append(modal);
    window.ApexI18n?.translateTree(modal);
    const status=modal.querySelector('#af-asset-status'),list=modal.querySelector('#af-asset-list');
    modal.querySelector('#af-assets-close').onclick=()=>modal.remove();
    const refresh=async()=>{
      try{
        const r=await ApexPrivateAssets.manage('list');list.innerHTML='';
        (r.assets||[]).forEach(asset=>{
          const row=document.createElement('div');row.className='glass';row.style.cssText='padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap';
          const label=document.createElement('span');label.style.cssText='font-size:12px;overflow-wrap:anywhere';label.textContent=(asset.path.includes('/stickers/')?'Наклейка · ':asset.path.includes('/parts/')?'3D-деталь · ':'Файл · ')+asset.path.split('/').pop()+' · '+(asset.enabled?'Опубликован':'Черновик');
          const actions=document.createElement('span');actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
          const toggle=document.createElement('button');toggle.className='btn';toggle.textContent=asset.enabled?'СНЯТЬ':'ОПУБЛИКОВАТЬ';toggle.onclick=async()=>{try{await ApexPrivateAssets.manage(asset.enabled?'unpublish':'publish',asset.path);window.__apexPartCache={};await ApexPrivateAssets.loadPublishedStickers();if(Garage?.rebuild)Garage.rebuild();await refresh();}catch(e){status.textContent=e.message;}};
          const replace=document.createElement('button');replace.className='btn';replace.textContent='ЗАМЕНИТЬ ФАЙЛ';
          const fileInput=document.createElement('input');fileInput.type='file';fileInput.style.display='none';fileInput.accept=asset.path.includes('/stickers/')?'.png,.jpg,.jpeg,.webp':'.glb,.gltf';fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;const ext=(file.name.split('.').pop()||'').toLowerCase(),allowed=asset.path.includes('/stickers/')?['png','jpg','jpeg','webp']:['glb','gltf'];if(!allowed.includes(ext)){status.textContent='Формат файла не совпадает с типом ресурса.';return;}if(file.size>12*1024*1024){status.textContent='Максимальный размер файла — 12 МБ.';return;}try{status.textContent='Заменяю файл...';await ApexPrivateAssets.upload(asset.path,file);await ApexPrivateAssets.manage('publish',asset.path);window.__apexPartCache={};await ApexPrivateAssets.loadPublishedStickers();if(Garage?.rebuild)Garage.rebuild();status.textContent='Файл заменён.';await refresh();}catch(e){status.textContent=e.message;}};
          replace.onclick=()=>fileInput.click();
          const del=document.createElement('button');del.className='btn';del.textContent='УДАЛИТЬ';del.style.background='#7f1d1d';del.onclick=async()=>{if(!confirm('Удалить файл '+asset.path+'?'))return;try{await ApexPrivateAssets.manage('delete',asset.path);window.__apexPartCache={};await ApexPrivateAssets.loadPublishedStickers();if(Garage?.rebuild)Garage.rebuild();await refresh();}catch(e){status.textContent=e.message;}};
          actions.append(toggle,replace,del);row.append(label,fileInput,actions);list.append(row);
        });
        if(!list.children.length)list.textContent='Файлов пока нет.';
      }catch(e){list.textContent=e.message;}
    };
    modal.querySelector('#af-asset-upload').onclick=async()=>{
      const file=modal.querySelector('#af-asset-file').files?.[0];if(!file){status.textContent='Сначала выбери файл.';return;}
      const type=modal.querySelector('#af-asset-type').value;
      const ext=(file.name.split('.').pop()||'').toLowerCase();
      const allowed=type==='stickers'?['png','jpg','jpeg','webp']:['glb','gltf'];
      if(!allowed.includes(ext)){status.textContent='Формат не подходит для выбранного типа.';return;}
      if(file.size>12*1024*1024){status.textContent='Максимальный размер файла — 12 МБ.';return;}
      const safe=file.name.replace(/[^A-Za-z0-9_.-]/g,'_').slice(-90);
      const path='published/'+(type==='stickers'?'stickers':'parts')+'/'+Date.now()+'_'+safe;
      const btn=modal.querySelector('#af-asset-upload');btn.disabled=true;btn.textContent='ЗАГРУЗКА...';status.textContent='';
      try{await ApexPrivateAssets.upload(path,file);await ApexPrivateAssets.manage('publish',path);window.__apexPartCache={};await ApexPrivateAssets.loadPublishedStickers();if(Garage?.rebuild)Garage.rebuild();status.textContent='Файл загружен и опубликован: '+safe;modal.querySelector('#af-asset-file').value='';await refresh();}
      catch(e){status.textContent=e.message||'Не удалось загрузить файл.';}
      finally{btn.disabled=false;btn.textContent='ЗАГРУЗИТЬ И ОПУБЛИКОВАТЬ';}
    };
    await refresh();
  };
  const openPlayers=async()=>{
    const prev=document.getElementById('af-players-modal');if(prev)prev.remove();
    const modal=document.createElement('div');modal.id='af-players-modal';modal.className='af-panel';
    modal.innerHTML='<div class="glass af-card" style="max-width:1080px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="font-racing">ИГРОКИ APEX</h2><button class="btn" id="af-players-close">✕</button></div><input id="af-player-search" type="search" autocomplete="off" placeholder="🔎 Найти игрока по никнейму..." style="width:100%;margin:10px 0 14px;padding:12px;border-radius:10px;background:#111827;color:#fff;border:1px solid rgba(255,255,255,.18);user-select:text"><div class="grid-2" style="grid-template-columns:minmax(190px,.8fr) minmax(0,1.5fr);gap:12px"><div id="af-player-list" style="display:grid;gap:7px;align-content:start;max-height:65vh;overflow:auto"></div><div id="af-player-board" class="glass" style="padding:14px;min-height:280px;max-height:65vh;overflow:auto"><div style="color:#aab6c8">Выбери игрока слева, чтобы открыть его личную доску.</div></div></div></div>';
    document.body.append(modal);
    modal.querySelector('#af-players-close').onclick=()=>{if(window.__apexDmTimer)clearInterval(window.__apexDmTimer);if(window.__apexProfileRenderer){try{window.__apexProfileRenderer.dispose();window.__apexProfileRenderer.forceContextLoss();}catch(_){}}modal.remove();};
    const list=modal.querySelector('#af-player-list'),search=modal.querySelector('#af-player-search'),board=modal.querySelector('#af-player-board');
    let players=[],target=null,searchTimer=null,detail=null;
    const admin=window.ApexSessionData?.verified===true&&['admin','owner'].includes(window.ApexSessionData.role);
    const showLastSeen=admin&&String(window.ApexSessionData?.username||'').toLowerCase()==='dron_n13';
    const locale=()=>window.ApexI18n?.getLanguage?.()==='ru'?'ru-RU':'en-US';
    const lastSeenLabel=ts=>{if(!showLastSeen)return '';if(!ts)return 'Последний раз: нет данных';const d=new Date(ts);if(Number.isNaN(d.getTime()))return 'Последний раз: нет данных';return Date.now()-d.getTime()<60000?'Сейчас в сети':'Был(а): '+d.toLocaleString(locale(),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});};
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const loadPlayers=async()=>{
      try{const r=await adminRequest('players',{query:search.value.trim()});players=r.players||[];renderList();}
      catch(e){list.textContent=e.message;}
    };
    const renderList=()=>{
      list.innerHTML='';
      players.forEach(p=>{
        const b=document.createElement('button');b.className='btn '+(target?.id===p.id?'btn-active':'');b.style.cssText='width:100%;justify-content:space-between;text-align:left;gap:8px';
        const left=document.createElement('span');left.style.cssText='display:flex;flex-direction:column;gap:3px;min-width:0;text-align:left';
        const name=document.createElement('span');name.textContent=p.username+' · '+(p.role==='player'?'Игрок':p.role);left.append(name);
        if(showLastSeen){const seen=document.createElement('small');seen.style.cssText='font-size:10px;color:'+(p.last_seen&&Date.now()-new Date(p.last_seen).getTime()<60000?'#4ade80':'#94a3b8')+';font-weight:500';seen.textContent=lastSeenLabel(p.last_seen);left.append(seen);}
        const right=document.createElement('span');right.style.cssText='font-weight:800;color:#facc15;white-space:nowrap';right.textContent=p.status==='banned'?'⛔':(['admin','owner'].includes(p.role)?'∞ 🪙':Number(p.coins||0).toLocaleString('ru-RU')+' 🪙');
        b.append(left,right);b.onclick=()=>selectPlayer(p);list.append(b);
      });
      if(!list.children.length)list.textContent='Игроки не найдены.';
      window.ApexI18n?.translateTree(list);
    };
    const selectPlayer=async p=>{
      if(window.__apexDmTimer){clearInterval(window.__apexDmTimer);window.__apexDmTimer=null;}
      target=p;renderList();board.innerHTML='<div style="color:#aab6c8">Загружаю личную доску...</div>';
      try{
        detail=await adminRequest('player_detail',{target_user_id:p.id});
        const x=detail.player,pres=detail.presence||{},inv=detail.inventory||[],car=pres.car_config||{};
        const itemNames={engine_v2:'Двигатель V2',engine_v4:'Двигатель V4',engine_v6:'Двигатель V6',engine_v8:'Двигатель V8',engine_v10:'Двигатель V10',engine_v12:'Двигатель V12',car_apex_sprint:'Apex Sprint RS',emoji_neon:'Набор эмоций Neon Pulse',emoji_drift:'Набор эмоций Drift Legends',emoji_luxe:'Набор эмоций Midnight Luxe',emoji_cute:'Набор эмоций Cute Garage',emoji_meme:'Набор эмоций Chaos Mode',emoji_champ:'Набор эмоций Champion Gold'};
        const items=inv.map(v=>itemNames[v.item_id]||v.item_id).map(esc);
        const carLabel=car.carId||car.car_id||'Автомобиль не выбран';
        board.innerHTML='<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><div><h2 style="margin:0 0 5px">'+esc(x.username)+'</h2><div id="af-player-balance" style="display:inline-flex;margin:5px 0 8px;padding:6px 10px;border-radius:8px;background:rgba(250,204,21,.12);color:#facc15;font-weight:800">🪙 '+(['admin','owner'].includes(x.role)?'∞':Number(x.coins||0).toLocaleString('ru-RU'))+'</div><div style="font-size:12px;color:#aab6c8">'+esc(x.role)+' · аккаунт с '+new Date(x.created_at).toLocaleDateString(locale())+'</div></div><span style="font-size:12px;color:'+(pres.online?'#4ade80':'#94a3b8')+'">'+(pres.online?(pres.car_config?.mode==='racing'?'● Гоняет':'● В сети'):'○ Не в сети')+(showLastSeen?'<div style="font-size:10px;color:#94a3b8;margin-top:4px;text-align:right">'+esc(lastSeenLabel(pres.last_seen))+'</div>':'')+'</span></div><div class="glass" style="padding:12px;margin:12px 0"><b>🚗 Машина игрока</b><div id="af-player-car-preview" style="width:100%;max-width:340px;margin:8px auto;background:rgba(0,0,0,.22);border-radius:10px;overflow:hidden"></div><div style="font-size:18px;margin-top:7px">'+esc(carLabel)+'</div><div style="font-size:12px;color:#aab6c8;margin-top:5px">Номер: '+esc(x.car_number??'—')+' · Цвет: '+esc(car.bodyColor||car.color||'не указан')+'</div><div style="font-size:11px;color:#aab6c8;margin-top:5px">Конфигурация: '+esc([car.engine,car.spoiler,car.drivetrain].filter(Boolean).join(' · ')||'не опубликована')+'</div>'+(pres.room_id?'<div style="font-size:11px;color:#4ade80;margin-top:7px">Комната: '+esc(pres.room_id)+'</div>':'')+'</div><div class="glass" style="padding:12px;margin-bottom:12px"><b>🧰 Куплено ('+inv.length+')</b><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+(items.length?items.map(n=>'<span style="padding:5px 8px;border-radius:7px;background:rgba(255,255,255,.08);font-size:11px">'+n+'</span>').join(''):'<span style="font-size:12px;color:#aab6c8">Пока нет покупок.</span>')+'</div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn btn-primary" id="af-open-chat">💬 Личный чат</button><button class="btn" id="af-open-shop">🛒 Магазин</button>'+(pres.online&&pres.room_id?'<button class="btn" id="af-join-room">ПЕРЕЙТИ В КОМНАТУ</button>':'')+'</div><div id="af-chat" class="glass" style="display:none;padding:10px;margin:10px 0"><b>Личный чат с '+esc(x.username)+'</b><div id="af-chat-messages" style="height:180px;overflow:auto;margin:8px 0;padding:8px;background:rgba(0,0,0,.2);border-radius:8px;font-size:12px;user-select:text"></div><div style="display:flex;gap:7px"><input id="af-chat-input" maxlength="1000" placeholder="Сообщение..." style="flex:1;min-width:0;user-select:text"><button class="btn btn-primary" id="af-chat-send">➤</button></div></div>'+(admin&&x.id!==Auth.account?.id?'<div class="glass" style="padding:12px;margin-top:12px"><b>👑 Управление игроком</b><label class="field-label">Подарить монеты</label><div style="display:flex;gap:7px"><input id="af-gift-amount" type="number" min="1" max="1000000000" placeholder="Сумма" style="flex:1;min-width:0"><button class="btn btn-primary" id="af-gift-coins">Подарить</button></div><label class="field-label">Забрать монеты у игрока</label><div style="display:flex;gap:7px"><input id="af-take-amount" type="number" min="1" max="1000000000" placeholder="Сумма" style="flex:1;min-width:0"><button class="btn" id="af-take-coins" style="border-color:rgba(248,113,113,.5);color:#fecaca">Списать</button></div><label class="field-label">Подарить товар / деталь / набор</label><div style="display:flex;gap:7px"><select id="af-gift-item-select" style="flex:1;min-width:0"><option value="emoji_neon">Набор Neon Pulse</option><option value="emoji_drift">Набор Drift Legends</option><option value="emoji_luxe">Набор Midnight Luxe</option><option value="emoji_cute">Набор Cute Garage</option><option value="emoji_meme">Набор Chaos Mode</option><option value="emoji_champ">Набор Champion Gold</option><option value="sticker_cyber">Наклейка Cyber Circuit</option><option value="sticker_sakura">Наклейка Sakura Drift</option><option value="sticker_royal">Наклейка Royal Gold</option><option value="car_apex_sprint">Apex Sprint RS</option><option value="engine_v8">Двигатель V8</option><option value="engine_v12">Двигатель V12</option><option value="spoiler_gt">Спойлер GT</option></select><button class="btn btn-primary" id="af-gift-item-submit">Сделать подарок</button></div><div style="display:flex;gap:7px;margin-top:12px"><button class="btn" id="af-kick" style="flex:1">Кикнуть</button><button class="btn" id="af-ban" style="flex:1;background:#7f1d1d">Забанить</button></div><div id="af-player-action-status" style="font-size:11px;color:#aab6c8;margin-top:8px"></div></div>':'')+'';
        window.ApexI18n?.translateTree(board);
        if((car.customParts||[]).length||(car.decals||[]).some(d=>String(d.id||'').startsWith('custom_'))){try{await ApexPrivateAssets.loadPublishedStickers();}catch(_){}}
        const previewHost=board.querySelector('#af-player-car-preview');
        try{
          const previewScene=new THREE.Scene();previewScene.background=new THREE.Color(0x111827);
          const previewCamera=new THREE.PerspectiveCamera(42,320/170,.1,100);previewCamera.position.set(5,3.2,6);previewCamera.lookAt(0,.55,0);
          if(window.__apexProfileRenderer){try{window.__apexProfileRenderer.dispose();window.__apexProfileRenderer.forceContextLoss();}catch(_){}}
          const previewRenderer=new THREE.WebGLRenderer({antialias:true,alpha:false});window.__apexProfileRenderer=previewRenderer;previewRenderer.setPixelRatio(1);previewRenderer.setSize(320,170);
          previewScene.add(new THREE.HemisphereLight(0xffffff,0x334155,1.5));
          const keyLight=new THREE.DirectionalLight(0xffffff,2);keyLight.position.set(4,8,5);previewScene.add(keyLight);
          const def=CARS.find(c=>c.id===carLabel)||CARS[0];const model=buildCarMesh(def,{...DEFAULT_SAVE,...car,bodyColor:car.bodyColor||def.defaultColor||'#ef4444',rimColor:car.rimColor||'#e2e8f0',tint:car.tint||'none',decals:Array.isArray(car.decals)?car.decals:[]});
          model.root.rotation.y=.65;previewScene.add(model.root);previewRenderer.render(previewScene,previewCamera);previewHost.append(previewRenderer.domElement);
        }catch(previewError){previewHost.textContent='3D-просмотр временно недоступен.';}
        board.querySelector('#af-open-shop').onclick=()=>{modal.remove();if(window.ApexShop)window.ApexShop.open();};
        const joinBtn=board.querySelector('#af-join-room');if(joinBtn)joinBtn.onclick=async()=>{try{const {data,error}=await apexSupabase.from('game_rooms').select('*').eq('id',pres.room_id).maybeSingle();if(error||!data)throw new Error('Комната больше не существует.');if(data.status!=='waiting')throw new Error('Игрок сейчас участвует в гонке. Подключение к уже начавшейся гонке пока недоступно.');modal.remove();await Multiplayer.joinRoom(data);}catch(e){const st=board.querySelector('#af-player-action-status');if(st)st.textContent=e.message;else toast(e.message);}};
        if(x.id===Auth.account?.id){const selfChat=board.querySelector('#af-open-chat');if(selfChat){selfChat.disabled=true;selfChat.textContent='Это твой профиль';selfChat.title='Личный чат с самим собой недоступен.';}}
        const chat=board.querySelector('#af-chat'),chatMessages=board.querySelector('#af-chat-messages'),chatInput=board.querySelector('#af-chat-input');
                const loadChat=async()=>{
          if(!chatMessages||!target)return;
          const uid=Auth.account?.id;
          const {data,error}=await apexSupabase.from('direct_messages').select('id,sender_id,content,created_at').or('and(sender_id.eq.'+uid+',recipient_id.eq.'+target.id+'),and(sender_id.eq.'+target.id+',recipient_id.eq.'+uid+')').order('created_at',{ascending:true}).limit(100);
          if(error){chatMessages.textContent='Чат пока недоступен: '+error.message;return;}
          chatMessages.innerHTML='';
          (data||[]).forEach(m=>{const row=document.createElement('div');row.style.cssText='margin:5px 0;padding:6px 8px;border-radius:7px;background:'+(m.sender_id===uid?'rgba(249,115,22,.18)':'rgba(255,255,255,.07)');const who=document.createElement('b');who.textContent=m.sender_id===uid?'Ты':'Игрок';const body=document.createElement('span');body.textContent=': '+m.content;row.append(who,body);chatMessages.append(row);});
          chatMessages.scrollTop=chatMessages.scrollHeight;
        };
        board.querySelector('#af-open-chat').onclick=async()=>{chat.style.display=chat.style.display==='none'?'block':'none';if(chat.style.display==='block'){await loadChat();if(window.__apexDmTimer)clearInterval(window.__apexDmTimer);window.__apexDmTimer=setInterval(loadChat,3500);}};
        board.querySelector('#af-chat-send').onclick=async()=>{
          const content=chatInput.value.trim();if(!content)return;
          const {error}=await apexSupabase.from('direct_messages').insert({sender_id:Auth.account.id,recipient_id:x.id,content});
          if(error){chatMessages.textContent='Не удалось отправить: '+error.message;return;}
          chatInput.value='';await loadChat();
        };
        chatInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();board.querySelector('#af-chat-send').click();}});
        if(admin){
          const status=board.querySelector('#af-player-action-status');
          board.querySelector('#af-gift-coins').onclick=async()=>{const amount=Number(board.querySelector('#af-gift-amount').value);try{const r=await adminRequest('gift_coins',{target_user_id:x.id,amount});x.coins=Number(r.coins);p.coins=Number(r.coins);if(detail?.player)detail.player.coins=Number(r.coins);const balance=board.querySelector('#af-player-balance');if(balance)balance.textContent='🪙 '+Number(r.coins).toLocaleString('ru-RU');renderList();status.textContent='Начислено '+amount.toLocaleString('ru-RU')+' монет. Новый баланс: '+Number(r.coins).toLocaleString('ru-RU');}catch(e){status.textContent=e.message;}};
          board.querySelector('#af-take-coins').onclick=async()=>{const amount=Number(board.querySelector('#af-take-amount').value);const btn=board.querySelector('#af-take-coins');if(!Number.isSafeInteger(amount)||amount<1||amount>1000000000){status.textContent='Укажи сумму от 1 до 1 000 000 000.';return;}btn.disabled=true;try{const r=await adminRequest('take_coins',{target_user_id:x.id,amount});x.coins=Number(r.coins);p.coins=Number(r.coins);if(detail?.player)detail.player.coins=Number(r.coins);const balance=board.querySelector('#af-player-balance');if(balance)balance.textContent='🪙 '+Number(r.coins).toLocaleString('ru-RU');renderList();status.textContent='Списано '+amount.toLocaleString('ru-RU')+' монет. Новый баланс: '+Number(r.coins).toLocaleString('ru-RU');}catch(e){status.textContent=e.message;}finally{btn.disabled=false;}};
          board.querySelector('#af-gift-item-submit').onclick=async()=>{const btn=board.querySelector('#af-gift-item-submit');const itemId=board.querySelector('#af-gift-item-select').value;btn.disabled=true;btn.textContent='ОТПРАВЛЯЮ...';try{const r=await adminRequest('gift_item',{target_user_id:x.id,item_id:itemId});await selectPlayer(p);const refreshedStatus=board.querySelector('#af-player-action-status');if(refreshedStatus)refreshedStatus.textContent='Подарок добавлен в инвентарь игрока: '+r.item_id;}catch(e){status.textContent=e.message;btn.disabled=false;btn.textContent='Сделать подарок';}};
          board.querySelector('#af-kick').onclick=async()=>{if(!confirm('Кикнуть '+x.username+'?'))return;try{await adminRequest('kick',{target_user_id:x.id,reason:'Кик администратором'});status.textContent='Команда кика отправлена.';}catch(e){status.textContent=e.message;}};
          board.querySelector('#af-ban').onclick=async()=>{if(!confirm('Забанить '+x.username+'? Он потеряет доступ к аккаунту.'))return;try{await adminRequest('ban',{target_user_id:x.id,reason:'Бан администратором'});status.textContent='Игрок заблокирован.'; }catch(e){status.textContent=e.message;}};
        }
      }catch(e){board.textContent=e.message||'Не удалось загрузить профиль.';}
    };
    search.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(loadPlayers,250);};
    await loadPlayers();
  };
  window.ApexFeatures={openShop:shop,openEmotes,openAdmin:admin,openPlayers,openAssets};
  window.addEventListener('keydown',e=>{
    if(e.repeat)return;
    if(e.code==='KeyQ'&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){admin();}
  });
  const updateTouch=()=>{touch.classList.remove('af-racing');};
  setInterval(updateTouch,350);
  window.addEventListener('blur',()=>touch.querySelectorAll('[data-key]').forEach(b=>press(b.dataset.key,false)));
})();
