/* Apex Racing bilingual UI: English by default, Russian selectable. */
(function(){
'use strict';
const STORAGE_KEY='apex-language';
const translations={
'ЗАГРУЗКА...':'LOADING...','Загрузка...':'Loading...',
'СОЗДАТЬ АККАУНТ':'CREATE ACCOUNT','С ВОЗВРАЩЕНИЕМ':'WELCOME BACK',
'Создай аккаунт Apex Racing. Он будет доступен на других устройствах.':'Create an Apex Racing account. It will be available on your other devices.',
'Войди в свой аккаунт Apex Racing.':'Sign in to your Apex Racing account.',
'Никнейм':'Username','Например, Racer_01':'For example, Racer_01',
'Номер машины (для мини-карты)':'Car number (for the minimap)','Например, 27':'For example, 27',
'Пароль':'Password','Минимум 8 символов':'At least 8 characters',
'ЗАРЕГИСТРИРОВАТЬСЯ':'REGISTER','УЖЕ ЕСТЬ АККАУНТ? ВОЙТИ':'ALREADY HAVE AN ACCOUNT? SIGN IN',
'Уже есть аккаунт? Войти':'Already have an account? Sign in',
'Нет аккаунта? Зарегистрироваться':'No account? Register',
'ВОЙТИ В ИГРУ':'SIGN IN','ПОДКЛЮЧЕНИЕ...':'CONNECTING...',
'Аккаунт хранится на сервере Apex Racing и доступен на других устройствах.':'Your account is stored on the Apex Racing server and is available on other devices.',
'Выйти':'Sign out','Монеты: ':'Coins: ','Выбери автомобиль':'Choose a car',
'3D-предпросмотр выбранной машины':'3D preview of the selected car','ВЫБРАТЬ АВТОМОБИЛЬ':'SELECT CAR',
'🏁 Начать гонку':'🏁 Start Race','👥 Игроки':'👥 Players','🛠️ Тестовая площадка':'🛠️ Test Track',
'🚗 Выбрать автомобиль':'🚗 Choose Car','🔧 Гараж и тюнинг':'🔧 Garage & Tuning','🛒 Магазин':'🛒 Shop',
'👑 Админ-панель':'👑 Admin Panel','🧩 Редактор карт':'🧩 Track Editor','⚙️ Настройки':'⚙️ Settings',
'ПАРАМЕТРЫ ЗАЕЗДА':'RACE SETTINGS','НАСТРОЙКИ':'SETTINGS','АККАУНТ':'ACCOUNT',
'Текущий никнейм':'Current username','Новый никнейм':'New username',
'ИЗМЕНИТЬ НИКНЕЙМ':'CHANGE USERNAME','Можно использовать 3–20 латинских букв, цифр и _. Никнейм должен быть свободен.':'Use 3–20 Latin letters, numbers, and _. The username must be available.',
'Номер машины':'Car number','ИЗМЕНИТЬ НОМЕР':'CHANGE NUMBER',
'Номер от 1 до 999; 13 зарезервирован. Номер 0 сбрасывает номер машины. Каждый установленный номер может принадлежать только одному игроку.':'Choose a number from 1 to 999; 13 is reserved. Number 0 resets your car number. Each number can belong to only one player.',
'БЕЗОПАСНОСТЬ':'SECURITY','Текущий пароль':'Current password','Введи текущий пароль':'Enter your current password',
'Новый пароль':'New password','Повтори новый пароль':'Repeat new password','ИЗМЕНИТЬ ПАРОЛЬ':'CHANGE PASSWORD',
'Для смены пароля нужно подтвердить текущий. Новый пароль должен содержать от 8 до 128 символов.':'You must confirm your current password to change it. The new password must be 8–128 characters long.',
'Качество графики':'Graphics Quality','Низкое':'Low','Среднее':'Medium','Высокое':'High','Ультра':'Ultra',
'Громкость звука':'Sound Volume','Погода по умолчанию':'Default Weather','Ясная погода':'Clear','Облачная погода':'Cloudy','Дождь':'Rain',
'Показывать HUD во время гонки':'Show HUD during the race','🎮 УПРАВЛЕНИЕ':'🎮 CONTROLS',
'Нажми на кнопку рядом с действием, затем нажми нужную клавишу.':'Click the button next to an action, then press the desired key.',
'📱 УПРАВЛЕНИЕ НА ТЕЛЕФОНЕ':'📱 MOBILE CONTROLS','Способ поворота':'Steering Method',
'Виртуальный стик':'Virtual Joystick','Наклон телефона (гироскоп)':'Phone Tilt (Gyroscope)',
'ВКЛЮЧИТЬ ГИРОСКОП':'ENABLE GYROSCOPE',
'На экране гонки появятся газ и тормоз. Режим наклона зависит от поддержки датчиков телефона и разрешения браузера.':'On-screen accelerator and brake controls will appear during the race. Tilt mode depends on phone sensor support and browser permissions.',
'Сбросить сохранение':'Reset Save','Готово':'Done','🌐 МУЛЬТИПЛЕЕР (ЭКСПЕРИМЕНТ)':'🌐 MULTIPLAYER (EXPERIMENT)',
'РАЗВЕРНИТЕСЬ!':'WRONG WAY!','ТЕСТОВЫЙ ИГРОК · ЛОКАЛЬНЫЙ · БЕЗ СОХРАНЕНИЯ':'TEST PLAYER · LOCAL · NOT SAVED','ВЫЙТИ ИЗ ТЕСТА':'EXIT TEST',
'Трасса':'Track','Круги':'Laps','Сложность':'Difficulty','Погода':'Weather',
'Войти в аккаунт.':'Sign in to your account.','Сначала войди в аккаунт.':'Please sign in first.',
'Никнейм: 3–20 символов, латинские буквы, цифры и _. ':'Username: 3–20 characters; Latin letters, numbers, and _. ',
'Номер 13 недоступен.':'Number 13 is unavailable.','Пароль должен содержать минимум 8 символов.':'Password must contain at least 8 characters.',
'Не удалось выполнить вход.':'Unable to sign in.','Ошибка соединения с сервером.':'Server connection error.',
'Профиль аккаунта не найден. Войди снова.':'Account profile not found. Please sign in again.',
'Этот аккаунт отключён.':'This account has been disabled.',
'Не удалось восстановить вход. Сессия сохранена — проверь соединение и попробуй ещё раз.':'Unable to restore your session. Your session is saved — check your connection and try again.',
'Твой аккаунт заблокирован.':'Your account has been banned.',
'Администратор отключил тебя от игры.':'An administrator disconnected you from the game.',
'Аккаунт заблокирован.':'Account suspended.','Ты был отключён администратором. Войди снова.':'You were disconnected by an administrator. Please sign in again.',
'Тестовый режим завершён. Возвращён основной аккаунт.':'Test mode ended. Your main account has been restored.',
'Доступ к аккаунту приостановлен администратором.':'Account access has been suspended by an administrator.',
'ТЕХНИЧЕСКИЕ РАБОТЫ':'MAINTENANCE','Извините, работа временно прервана. Идут технические работы.':'Sorry, the service is temporarily unavailable due to maintenance.',
'Окно технической паузы закроется автоматически после завершения работ.':'This maintenance screen will close automatically when work is complete.',
'Низкое качество':'Low','Среднее качество':'Medium','Высокое качество':'High',
'Сохранение сброшено':'Save reset','Это уже твой текущий номер.':'This is already your current number.',
'Это уже твой текущий никнейм.':'This is already your current username.',
'Возврат на трассу отключён на тестовой площадке.':'Returning to the track is disabled on the test area.',
'В тестовом режиме сетевые комнаты отключены: тестовый аккаунт существует только локально.':'Online rooms are disabled in test mode: the test account exists only locally.',
'Комната заполнена':'Room is full','Заезд уже начался':'The race has already started',
'Не удалось войти: ':'Unable to join: ','Не удалось создать комнату: ':'Unable to create room: ',
'Комната':'Room','Игрок':'Player','Гонщик':'Racer','В сети':'Online','Не в сети':'Offline',
'Пока нет покупок.':'No purchases yet.','Сообщение...':'Message...',
'Подарить монеты':'Give coins','Забрать монеты у игрока':'Take coins from player',
'Подарить товар / деталь / набор':'Give an item / part / bundle','Сделать подарок':'Send Gift',
'Кикнуть':'Kick','Забанить':'Ban','ОТКРЫТЬ ИГРОКОВ':'OPEN PLAYERS',
'ОТКРЫТЬ БИБЛИОТЕКУ':'OPEN LIBRARY','ОТКРЫТЬ':'OPEN',
'ТЕСТОВЫЙ РЕЖИМ':'TEST MODE','Войти как обычный игрок без прав администратора. Аккаунт существует только в памяти браузера и не создаётся на сервере.':'Enter as a regular player without administrator privileges. This account exists only in browser memory and is not created on the server.',
'Роль администратора подтверждена сервером.':'Administrator role verified by the server.',
'Сбоку':'Side','Сзади':'Rear','Обзор':'Overview',
'ВЫБРАТЬ':'SELECT','ОТМЕНА':'CANCEL','ЗАКРЫТЬ':'CLOSE','СОХРАНИТЬ':'SAVE',
'НАЗАД':'BACK','ПРОДОЛЖИТЬ':'CONTINUE','ПАУЗА':'PAUSE','ВОЗОБНОВИТЬ':'RESUME',
'РЕЗУЛЬТАТЫ':'RESULTS','ФИНИШ':'FINISH','ВЫЙТИ':'EXIT','ПОДТВЕРДИТЬ':'CONFIRM',
'Сложность':'Difficulty','Лёгкая':'Easy','Средняя':'Normal','Сложная':'Hard',
'Нормальная':'Normal','Сухо':'Dry','Мокро':'Wet','Случайная':'Random',
'ОТКРЫТЬ МАГАЗИН':'OPEN SHOP','КУПИТЬ':'BUY','ПОЛУЧИТЬ':'GET',
'Доступно':'Available','Недостаточно монет':'Not enough coins',
'Успешно':'Success','Ошибка':'Error','Загрузка':'Loading',
'Неверный пароль или никнейм.':'Incorrect username or password.',
'Язык':'Language','Language / Язык':'Language'
};
const reverse={};
Object.keys(translations).forEach(ru=>{reverse[translations[ru]]=ru;});
let language='en',observer=null;
function translateString(value){
 if(!value)return value;
 const dict=language==='en'?translations:reverse;
 if(dict[value])return dict[value];
 let result=value;
 const keys=Object.keys(dict).sort((a,b)=>b.length-a.length);
 for(const key of keys)if(result.includes(key))result=result.split(key).join(dict[key]);
 return result;
}
function translateTree(root){
 if(!root)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(n=>{const v=translateString(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v;});
 if(root.nodeType===1){
  const els=[root,...root.querySelectorAll('*')];
  els.forEach(el=>{
   ['placeholder','title','aria-label'].forEach(a=>{if(el.hasAttribute(a)){const v=translateString(el.getAttribute(a));if(v!==el.getAttribute(a))el.setAttribute(a,v);}});
  });
 }
}
function setLanguage(next){
 language=next==='ru'?'ru':'en';
 try{localStorage.setItem(STORAGE_KEY,language);}catch(_){}
 document.documentElement.lang=language;
 document.querySelectorAll('#account-language,#settings-language').forEach(el=>{if(el.value!==language)el.value=language;});
 if(observer)observer.disconnect();
 translateTree(document.body);
 if(observer)observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
}
function init(){
 try{language=localStorage.getItem(STORAGE_KEY)==='ru'?'ru':'en';}catch(_){language='en';}
 observer=new MutationObserver(records=>{
  observer.disconnect();
  for(const r of records){
   if(r.type==='characterData'){const v=translateString(r.target.nodeValue);if(v!==r.target.nodeValue)r.target.nodeValue=v;}
   else if(r.type==='childList')r.addedNodes.forEach(n=>{if(n.nodeType===1||n.nodeType===3)translateTree(n);});
   else if(r.type==='attributes'){const v=translateString(r.target.getAttribute(r.attributeName));if(v!==r.target.getAttribute(r.attributeName))r.target.setAttribute(r.attributeName,v);}
  }
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
 });
 setLanguage(language);
}
window.ApexI18n={setLanguage,getLanguage:()=>language};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();