/* ============================================================
   UBDOZ Admin Panel v3 — with Media Upload
   API: https://api.ubdoz.unilayer.solutions
   Auth: AWS SDK v2 → CognitoIdentityServiceProvider
   ============================================================ */

const API = 'https://api.ubdoz.unilayer.solutions';
const POOL_ID = 'eu-north-1_wmN5OAbun';
const CLIENT_ID = '56qp1102ceigujq0vsi121h61k';
const REGION = 'eu-north-1';

let cognito = null;
try { AWS.config.region = REGION; cognito = new AWS.CognitoIdentityServiceProvider({ region: REGION }); console.log('✅ AWS SDK loaded'); } catch (e) { console.warn('AWS SDK:', e); }

let authTokens = null;
function saveTokens(r) { authTokens = { idToken: r.IdToken, accessToken: r.AccessToken, refreshToken: r.RefreshToken || authTokens?.refreshToken || null }; try { sessionStorage.setItem('ubdoz_tokens', JSON.stringify(authTokens)); } catch(e) {} }
function loadTokens() { try { const s = sessionStorage.getItem('ubdoz_tokens'); if (s) authTokens = JSON.parse(s); } catch(e) {} }
function clearTokens() { authTokens = null; try { sessionStorage.removeItem('ubdoz_tokens'); } catch(e) {} }
function decodeJwt(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); } catch(e) { return {}; } }

let currentUser = null, currentPage = 'dashboard', wizardStep = 0, wizardForm = resetWizardForm();
let usersFilterRole = 'all', usersSearch = '', listingsFilterStatus = 'all';
let wizardListingId = null; // ID объекта после публикации — для загрузки медиа

function resetWizardForm() {
  return { property_type:'',listing_type:'',address_type:'street',street:'',building_number:'',corpus:'',block_name:'',block_number:'',
    project_name:'',building_in_project:'',apartment_number:'',city:'Ташкент',district:'',city_slug:'tashkent',
    area_total:'',area_living:'',area_kitchen:'',bedrooms:'',bathrooms:'',rooms:'',floor_current:'',floor_total:'',
    building_type:'',condition:'',finish:'',year_built:'',ceiling_height:'',heating:'',
    amenities:[],ai_description:'',price_usd:'',price_negotiable:false,currency:'USD',contact_name:'',contact_phone:'',contact_email:'' };
}

const ROLES={buyer:'Покупатель',agent:'Агент',developer:'Застройщик',admin:'Админ'};
const ROLE_COLORS={buyer:{bg:'#EFF6FF',text:'#1D4ED8'},agent:{bg:'#F0FDF4',text:'#16A34A'},developer:{bg:'#FFF7ED',text:'#EA580C'},admin:{bg:'#FDF2F8',text:'#DB2777'}};
const PROPERTY_TYPES={apartment:{ru:'Квартира',icon:'🏢'},house:{ru:'Дом',icon:'🏠'},villa:{ru:'Вилла',icon:'🏡'},commercial:{ru:'Коммерческая',icon:'🏪'},land:{ru:'Участок',icon:'🌳'},newbuild:{ru:'Новостройка',icon:'🏗️'}};
const LISTING_TYPES={sale:'Продажа',rent:'Аренда'};
const STATUS_MAP={draft:{label:'Черновик',css:'badge-gray'},moderation:{label:'На модерации',css:'badge-yellow'},active:{label:'Активно',css:'badge-green'},sold:{label:'Продано',css:'badge-blue'},archived:{label:'Архив',css:'badge-gray'},rejected:{label:'Отклонено',css:'badge-red'}};
const AMENITIES=[{key:'pool',label:'Бассейн',icon:'🏊'},{key:'gym',label:'Спортзал',icon:'🏋️'},{key:'playground',label:'Дет. площадка',icon:'🛝'},{key:'parking',label:'Парковка',icon:'🅿️'},{key:'concierge',label:'Консьерж',icon:'🛎️'},{key:'security',label:'Охрана',icon:'🔒'},{key:'elevator',label:'Лифт',icon:'🛗'},{key:'garden',label:'Двор/сад',icon:'🌳'},{key:'balcony',label:'Балкон',icon:'🪟'},{key:'ac',label:'Кондиционер',icon:'❄️'},{key:'internet',label:'Интернет',icon:'📡'},{key:'gas',label:'Газ',icon:'🔥'}];

const $=id=>document.getElementById(id);
const esc=s=>s?String(s).replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'):'';
const fmtDate=iso=>iso?new Date(iso).toLocaleDateString('ru-RU'):'—';
const fmtPrice=n=>n?'$'+Number(n).toLocaleString():'';
function showEl(id){$(id)&&($(id).style.display='')}
function hideEl(id){$(id)&&($(id).style.display='none')}
function showError(id,msg){const el=$(id);if(el){el.textContent='⚠ '+msg;el.style.display='flex'}}
function hideError(id){const el=$(id);if(el)el.style.display='none'}
function getToken(){return authTokens?.idToken||null}

async function api(method,path,body){
  const headers={'Content-Type':'application/json'};
  const token=getToken();if(token)headers['Authorization']=token;
  const opts={method,headers};
  if(body&&method!=='GET')opts.body=JSON.stringify(body);
  const res=await fetch(API+path,opts);
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw{status:res.status,...data};
  return data;
}

// ============================================================
// MEDIA UPLOAD HELPERS
// ============================================================
async function uploadMediaFile(listingId, file) {
  // 1. Get presigned URL
  const resp = await api('POST', '/media/upload', {
    listingId, filename: file.name, contentType: file.type, size: file.size,
  });
  // 2. Upload to S3
  await fetch(resp.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
  return resp; // { uploadUrl, mediaId, s3Key }
}

async function deleteMedia(mediaId) {
  return api('DELETE', '/media/' + mediaId);
}

async function setPrimaryMedia(mediaId) {
  return api('PUT', '/media/' + mediaId, { isPrimary: true });
}

// Upload floor plan (special type)
async function handleFloorPlanUpload(listingId) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp';
  input.onchange = async () => {
    const file = input.files[0]; if (!file) return;
    try {
      // First delete existing floor plan if any
      const l = await api('GET', '/listings/' + listingId);
      const existing = (l.media||[]).find(m => m.type === 'floorPlan');
      if (existing) await deleteMedia(existing.mediaId || existing.media_id).catch(() => {});
      // Upload new — we'll use media-upload with a special filename marker
      const resp = await api('POST', '/media/upload', {
        listingId, filename: 'floorplan_' + file.name, contentType: file.type, size: file.size,
      });
      await fetch(resp.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      // Set type to floorPlan in media table
      await api('PUT', '/media/' + resp.mediaId, { captionRu: 'floorPlan' }).catch(() => {});
      openEditListing(listingId);
    } catch(e) { alert('Ошибка: ' + (e.message || JSON.stringify(e))); }
  };
  input.click();
}

function renderMediaGallery(media, listingId) {
  if (!media || !media.length) return '<div style="color:var(--text-secondary);font-size:13px;padding:12px 0">Нет фото</div>';
  return `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${media.map(m => {
    const isPrimary = m.isPrimary || m.is_primary;
    return `<div style="position:relative;border-radius:8px;overflow:hidden;border:2px solid ${isPrimary ? 'var(--accent)' : 'var(--border)'}">
      <img src="${m.url}" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1 1%22><rect fill=%22%23eee%22 width=%221%22 height=%221%22/></svg>'">
      ${isPrimary ? '<div style="position:absolute;top:4px;left:4px;background:var(--accent);color:#fff;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600">Главное</div>' : ''}
      <div style="position:absolute;bottom:0;left:0;right:0;display:flex;gap:2px;padding:4px;background:rgba(0,0,0,0.5)">
        ${!isPrimary ? `<button onclick="handleSetPrimary('${m.mediaId||m.media_id}','${listingId}')" style="flex:1;padding:2px;border:none;border-radius:3px;background:rgba(255,255,255,0.9);cursor:pointer;font-size:10px" title="Сделать главным">⭐</button>` : ''}
        <button onclick="handleDeleteMedia('${m.mediaId||m.media_id}','${listingId}')" style="flex:1;padding:2px;border:none;border-radius:3px;background:rgba(255,255,255,0.9);cursor:pointer;font-size:10px;color:var(--error)" title="Удалить">🗑</button>
      </div>
    </div>`;
  }).join('')}</div>`;
}

async function handleDeleteMedia(mediaId, listingId) {
  if (!confirm('Удалить фото?')) return;
  try { await deleteMedia(mediaId); openEditListing(listingId); } catch(e) { alert('Ошибка: ' + (e.message || JSON.stringify(e))); }
}

async function handleSetPrimary(mediaId, listingId) {
  try { await setPrimaryMedia(mediaId); openEditListing(listingId); } catch(e) { alert('Ошибка: ' + (e.message || JSON.stringify(e))); }
}

async function handleMediaUpload(listingId) {
  const input = document.createElement('input');
  input.type = 'file'; input.multiple = true; input.accept = 'image/jpeg,image/png,image/webp,video/mp4';
  input.onchange = async () => {
    const files = Array.from(input.files);
    if (!files.length) return;
    await uploadFilesWithProgress(listingId, files, 'media-upload-status');
    setTimeout(() => openEditListing(listingId), 500);
  };
  input.click();
}

// Shared upload logic with progress
async function uploadFilesWithProgress(listingId, files, statusElId) {
  const statusEl = $(statusElId);
  let ok = 0, fail = 0;
  for (const f of files) {
    if (statusEl) statusEl.textContent = `Загрузка ${ok+1}/${files.length}...`;
    try { await uploadMediaFile(listingId, f); ok++; } catch(e) { fail++; console.error('Upload:', e); }
  }
  if (statusEl) statusEl.textContent = `✅ ${ok} загружено${fail?' (ошибок: '+fail+')':''}`;
  // Auto-set first as primary if none set
  if (ok > 0) {
    try {
      const l = await api('GET', '/listings/' + listingId);
      const m = l.media;
      if (m?.length && !m.some(x => x.isPrimary || x.is_primary)) {
        await setPrimaryMedia(m[0].mediaId || m[0].media_id);
      }
    } catch(e) {}
  }
  return { ok, fail };
}

// Paste image from clipboard (Ctrl+V)
function setupPasteListener(listingId, statusElId) {
  const handler = async (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          // Give it a name based on timestamp
          const ext = file.type.split('/')[1] || 'png';
          const named = new File([file], `paste_${Date.now()}.${ext}`, { type: file.type });
          imageFiles.push(named);
        }
      }
    }
    if (imageFiles.length) {
      e.preventDefault();
      await uploadFilesWithProgress(listingId, imageFiles, statusElId);
      // Refresh gallery
      if (currentPage === 'listings' || currentPage === 'moderation') {
        openEditListing(listingId);
      } else {
        loadWizardMedia();
      }
    }
  };
  // Remove old listener if any
  document.removeEventListener('paste', window._pasteHandler);
  window._pasteHandler = handler;
  document.addEventListener('paste', handler);
}

// Find duplicate/similar listings for moderation
async function findDuplicates(listing) {
  try {
    const filters = { status: '*' };
    if (listing.district) filters['location.district'] = listing.district;
    const data = await api('POST', '/listings/query', { filters, sort: 'created_at_desc', limit: 20 });
    const similar = (data.results || []).filter(l => {
      if (l.listing_id === listing.listing_id) return false;
      // Match by: same bedrooms + similar area (±20%) + same district
      const sameRooms = l.bedrooms && listing.bedrooms && l.bedrooms === listing.bedrooms;
      const similarArea = l.area_total && listing.area_total && 
        Math.abs(l.area_total - listing.area_total) / listing.area_total < 0.2;
      const similarPrice = l.price_usd && listing.price_usd && 
        Math.abs(l.price_usd - listing.price_usd) / listing.price_usd < 0.15;
      return (sameRooms && similarArea) || (sameRooms && similarPrice) || (similarArea && similarPrice);
    });
    return similar.slice(0, 3);
  } catch(e) { return []; }
}

// ============================================================
// AUTH
// ============================================================
function showLogin(){hideEl('register-form');showEl('login-form')}
function showRegister(){hideEl('login-form');showEl('register-form');$('reg-step-1').style.display='';$('reg-step-2').style.display='none';$('reg-progress').style.width='50%';$('reg-step-label').textContent='Шаг 1 из 2'}
function regNextStep(){if(!$('reg-name').value.trim()||!$('reg-email').value.trim()){showError('reg-error','Заполните имя и email');return}hideError('reg-error');$('reg-step-1').style.display='none';$('reg-step-2').style.display='';$('reg-progress').style.width='100%';$('reg-step-label').textContent='Шаг 2 из 2'}
function regPrevStep(){$('reg-step-2').style.display='none';$('reg-step-1').style.display='';$('reg-progress').style.width='50%';$('reg-step-label').textContent='Шаг 1 из 2';hideError('reg-error')}

function handleLogin(){
  const email=$('login-email').value.trim(),pass=$('login-password').value;
  if(!email||!pass){showError('login-error','Заполните все поля');return}
  if(!cognito){showError('login-error','AWS SDK не загружен');return}
  hideError('login-error');
  const btn=document.querySelector('#login-form .btn-primary');if(btn){btn.disabled=true;btn.textContent='Вход...'}
  cognito.initiateAuth({AuthFlow:'USER_PASSWORD_AUTH',ClientId:CLIENT_ID,AuthParameters:{USERNAME:email,PASSWORD:pass}},async(err,data)=>{
    if(btn){btn.disabled=false;btn.textContent='Войти'}
    if(err){let msg='Неверный email или пароль';if(err.code==='UserNotConfirmedException')msg='Email не подтверждён';else if(err.code==='UserNotFoundException')msg='Пользователь не найден';else if(err.code==='NotAuthorizedException')msg='Неверный email или пароль';showError('login-error',msg);return}
    if(data.ChallengeName==='NEW_PASSWORD_REQUIRED'){showError('login-error','Нужна смена пароля');return}
    saveTokens(data.AuthenticationResult);const p=decodeJwt(data.AuthenticationResult.IdToken);
    const user={sub:p.sub,email:p.email,name:p.name||p.email?.split('@')[0]||'User',role:p['custom:role']||'buyer',token:data.AuthenticationResult.IdToken};
    try{await api('POST','/auth/sync')}catch(e){console.warn('sync:',e)}
    loginAs(user);
  });
}
function handleRegister(){
  const name=$('reg-name').value.trim(),email=$('reg-email').value.trim(),phone=$('reg-phone').value.trim(),role=$('reg-role').value;
  const pass=$('reg-password').value,confirm=$('reg-confirm').value;
  if(!pass||pass.length<8){showError('reg-error','Пароль минимум 8 символов');return}
  if(pass!==confirm){showError('reg-error','Пароли не совпадают');return}
  if(!cognito){showError('reg-error','AWS SDK не загружен');return}
  hideError('reg-error');const btn=document.querySelector('#reg-step-2 .btn-primary');if(btn){btn.disabled=true;btn.textContent='Создание...'}
  cognito.signUp({ClientId:CLIENT_ID,Username:email,Password:pass,UserAttributes:[{Name:'email',Value:email},{Name:'name',Value:name},{Name:'custom:role',Value:role},...(phone?[{Name:'phone_number',Value:phone}]:[])]},
  (err)=>{if(btn){btn.disabled=false;btn.textContent='Создать аккаунт'}
    if(err){showError('reg-error',err.code==='UsernameExistsException'?'Email уже зарегистрирован':err.message);return}
    $('register-form').innerHTML=`<h1 class="auth-title">Подтвердите email</h1><div class="alert alert-success">Код отправлен на ${esc(email)}</div>
      <div class="form-group"><label class="form-label">Код</label><input type="text" id="confirm-code" class="form-input" placeholder="123456"/></div>
      <div id="confirm-error" class="alert alert-error" style="display:none"></div>
      <button class="btn btn-primary btn-lg btn-full" onclick="handleConfirm('${esc(email)}')">Подтвердить</button>
      <p class="auth-switch"><a href="#" onclick="showLogin();return false">К входу</a></p>`;
  });
}
function handleConfirm(email){const code=$('confirm-code').value.trim();if(!code){showError('confirm-error','Введите код');return}
  cognito.confirmSignUp({ClientId:CLIENT_ID,Username:email,ConfirmationCode:code},(err)=>{if(err){showError('confirm-error',err.message);return}showLogin();$('login-email').value=email})}

function loginAs(user){currentUser=user;hideEl('auth-screen');showEl('admin-panel');updateUserUI();
  if(user.role==='agent'||user.role==='developer')navigate('wizard');else navigate('dashboard')}
function handleLogout(){if(cognito&&authTokens?.accessToken)cognito.globalSignOut({AccessToken:authTokens.accessToken},()=>{});clearTokens();currentUser=null;showEl('auth-screen');hideEl('admin-panel');$('login-email').value='';$('login-password').value='';showLogin()}
function updateUserUI(){if(!currentUser)return;const{name,role}=currentUser;const i=(name||'?')[0].toUpperCase();
  ['sidebar-avatar','topbar-avatar'].forEach(id=>$(id)&&($(id).textContent=i));['sidebar-username','topbar-username'].forEach(id=>$(id)&&($(id).textContent=name));['sidebar-userrole','topbar-userrole'].forEach(id=>$(id)&&($(id).textContent=ROLES[role]||role))}

(function init(){
  // Lang switcher
  const ls = $('admin-lang-switcher');
  if (ls) ls.innerHTML = renderLangSwitcher();
  document.addEventListener('langchange', () => {
    const ls2 = $('admin-lang-switcher'); if (ls2) ls2.innerHTML = renderLangSwitcher();
    if (currentUser) navigate(currentPage);
  });
  // Auto-login
  loadTokens();if(!authTokens?.idToken)return;const p=decodeJwt(authTokens.idToken);
  if(p.exp&&p.exp*1000<Date.now()){clearTokens();return}
  loginAs({sub:p.sub,email:p.email,name:p.name||p.email?.split('@')[0]||'User',role:p['custom:role']||'buyer',token:authTokens.idToken})
})();

// ============================================================
// NAVIGATION
// ============================================================
function navigate(page){currentPage=page;document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
  document.querySelectorAll('.page').forEach(el=>el.classList.remove('active'));const pageEl=$('page-'+page);if(pageEl)pageEl.classList.add('active');
  switch(page){case 'dashboard':renderDashboard();break;case 'moderation':renderModeration();break;case 'users':renderUsers();break;case 'listings':renderListings();break;case 'wizard':renderWizard();break;case 'settings':renderSettings();break}}
function toggleSidebar(){$('sidebar').classList.toggle('collapsed')}

// ============================================================
// DASHBOARD
// ============================================================
async function renderDashboard(){const p=$('page-dashboard');p.innerHTML=`<h2 class="page-title">${t('nav.dashboard')}</h2><p class="page-subtitle">${t('loading')}</p>`;
  try{let stats={};try{stats=await api('GET','/admin/stats')}catch(e){const d=await api('POST','/listings/query',{filters:{status:'*'},limit:1});stats={total_listings:d.total||0}}
  const recent=await api('POST','/listings/query',{filters:{status:'*'},sort:'created_at_desc',limit:5}).catch(()=>({results:[]}));
  $('mod-count').textContent=stats.moderation_count||0;
  p.innerHTML=`<h2 class="page-title">${t('nav.dashboard')}</h2><div class="grid-4 mb-32">
    <div class="stat-card"><div class="stat-icon" style="background:rgba(245,158,11,0.1)">⏳</div><div><div class="stat-label">${t('dash.on_moderation')}</div><div class="stat-value">${stats.moderation_count||0}</div></div></div>
    <div class="stat-card"><div class="stat-icon" style="background:rgba(74,140,111,0.1)">🏢</div><div><div class="stat-label">${t('dash.active_listings')}</div><div class="stat-value">${stats.active_count||0}</div></div></div>
    <div class="stat-card"><div class="stat-icon" style="background:rgba(37,99,235,0.1)">👥</div><div><div class="stat-label">${t('dash.total_users')}</div><div class="stat-value">${stats.total_users||0}</div></div></div>
    <div class="stat-card"><div class="stat-icon" style="background:rgba(22,163,74,0.1)">📊</div><div><div class="stat-label">${t('dash.total_listings')}</div><div class="stat-value">${stats.total_listings||0}</div></div></div></div>
    ${stats.buyers_count!==undefined?`<div class="grid-2"><div class="card"><h3 style="font-size:15px;font-weight:600;margin-bottom:16px">По ролям</h3>
      ${['buyer','agent','developer'].map(r=>{const c=stats[r+'s_count']||0;const t=stats.total_users||1;return`<div><div class="role-bar-label"><span>${ROLES[r]}</span><span class="count">${c}</span></div><div class="role-bar"><div class="role-bar-fill" style="width:${(c/t*100).toFixed(0)}%;background:${ROLE_COLORS[r].text}"></div></div></div>`}).join('')}</div>
    <div class="card"><h3 style="font-size:15px;font-weight:600;margin-bottom:16px">По статусам</h3>
      ${['active','moderation','sold','rejected','archived'].map(s=>{const c=stats[s+'_count']||0;const t=stats.total_listings||1;return`<div><div class="role-bar-label"><span>${STATUS_MAP[s]?.label||s}</span><span class="count">${c}</span></div><div class="role-bar"><div class="role-bar-fill" style="width:${(c/t*100).toFixed(0)}%;background:var(--accent)"></div></div></div>`}).join('')}</div></div>`:''}
    <div class="card" style="margin-top:16px"><h3 style="font-size:15px;font-weight:600;margin-bottom:16px">Последние</h3>
      ${!recent.results?.length?'<div class="empty-state"><div class="empty-icon">📭</div><div class="empty-title">Нет объектов</div></div>':
        recent.results.map(l=>`<div class="activity-item"><div class="activity-icon" style="background:rgba(74,140,111,0.1)">${PROPERTY_TYPES[l.property_type]?.icon||'🏠'}</div>
          <div style="flex:1"><div class="activity-text">${esc(l.title_ru||l.title_uz||'—')}</div><div class="activity-time">${fmtPrice(l.price_usd)} · ${esc(l.district||'')} · ${fmtDate(l.created_at)}</div></div>
          <span class="badge ${STATUS_MAP[l.status]?.css||'badge-gray'}">${STATUS_MAP[l.status]?.label||l.status}</span></div>`).join('')}</div>`;
  }catch(e){p.innerHTML=`<h2 class="page-title">Дашборд</h2><div class="alert alert-error">Ошибка: ${esc(e.message||String(e))}</div>`}}

// ============================================================
// MODERATION
// ============================================================
async function renderModeration(){const p=$('page-moderation');p.innerHTML='<h2 class="page-title">Модерация</h2><p class="page-subtitle">Загрузка...</p>';
  try{const data=await api('POST','/listings/query',{filters:{status:'moderation'},sort:'created_at_desc',limit:50});const items=data.results||[];
  $('mod-count').textContent=items.length;
  if(!items.length){p.innerHTML='<h2 class="page-title">Модерация</h2><div class="card"><div class="empty-state"><div class="empty-icon">✅</div><div class="empty-title">Всё проверено!</div></div></div>';return}
  p.innerHTML=`<h2 class="page-title">Модерация</h2><p class="page-subtitle">${data.total||items.length} ожидают</p><div id="mod-list">${items.map(modCard).join('')}</div>`;
  }catch(e){p.innerHTML=`<h2 class="page-title">Модерация</h2><div class="alert alert-error">${esc(e.message||String(e))}</div>`}}

function modCard(l){const pt=PROPERTY_TYPES[l.property_type]||{ru:l.property_type,icon:'🏠'};
  return`<div class="mod-card" id="mod-${l.listing_id}"><div class="mod-card-inner">
    <div class="mod-thumb"><div class="mod-thumb-emoji">${l.primary_photo_url?`<img src="${l.primary_photo_url}" style="width:100%;height:100%;object-fit:cover;border-radius:8px" onerror="this.outerHTML='${pt.icon}'">`
      :pt.icon}</div>${l.media_count?`<span class="badge badge-blue">${l.media_count} фото</span>`:''}</div>
    <div class="mod-body"><div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">
      <div><div class="mod-title">${esc(l.title_ru||l.title_uz||'—')}</div><div class="mod-badges"><span class="badge badge-primary">${pt.ru}</span>
        <span class="badge ${l.listing_type==='sale'?'badge-green':'badge-blue'}">${LISTING_TYPES[l.listing_type]||l.listing_type}</span></div></div>
      <div class="mod-price">${fmtPrice(l.price_usd)}${l.listing_type==='rent'?'<span class="mod-price-suffix">/мес</span>':''}</div></div>
      <div class="mod-meta">${l.area_total?`<span>${l.area_total} м²</span>`:''}${l.bedrooms?`<span>${l.bedrooms} комн.</span>`:''}${l.floor_current?`<span>${l.floor_current}/${l.floor_total} эт.</span>`:''}${l.district?`<span>📍 ${esc(l.district)}</span>`:''}${l.owner_name?`<span>👤 ${esc(l.owner_name)}</span>`:''}<span>🕐 ${fmtDate(l.created_at)}</span></div>
      <div class="mod-actions"><button class="btn btn-success btn-sm" onclick="modApprove('${l.listing_id}')">✓ Одобрить</button>
        <button class="btn btn-danger btn-sm" onclick="modToggleReject('${l.listing_id}')">✕ Отклонить</button>
        <button class="btn btn-ghost btn-sm" onclick="openEditListing('${l.listing_id}')">✏️</button></div></div></div>
    <div class="mod-reject-panel" id="reject-${l.listing_id}"><div class="form-group"><label class="form-label">Причина:</label>
      <textarea class="form-textarea" id="reject-reason-${l.listing_id}" placeholder="Причина..." style="border-color:var(--error)"></textarea></div>
      <div class="btn-row" style="justify-content:flex-start"><button class="btn btn-danger btn-sm" onclick="modReject('${l.listing_id}')">Отклонить</button>
        <button class="btn btn-ghost btn-sm" onclick="modToggleReject('${l.listing_id}')">Отмена</button></div></div></div>`}

async function modApprove(id){try{await api('PUT','/listings/'+id,{status:'active'});const c=$('mod-'+id);if(c)c.remove();$('mod-count').textContent=document.querySelectorAll('.mod-card').length}catch(e){alert('Ошибка: '+(e.message||JSON.stringify(e)))}}
function modToggleReject(id){const p=$('reject-'+id);if(p)p.classList.toggle('open')}
async function modReject(id){const r=$('reject-reason-'+id)?.value;if(!r){alert('Укажите причину');return}
  try{await api('PUT','/listings/'+id,{status:'rejected'});const c=$('mod-'+id);if(c)c.remove();$('mod-count').textContent=document.querySelectorAll('.mod-card').length}catch(e){alert('Ошибка: '+(e.message||JSON.stringify(e)))}}

// ============================================================
// USERS
// ============================================================
async function renderUsers(){const p=$('page-users');p.innerHTML='<h2 class="page-title">Пользователи</h2><p class="page-subtitle">Загрузка...</p>';
  try{const qs=new URLSearchParams({limit:'50',page:'1'});if(usersFilterRole!=='all')qs.set('role',usersFilterRole);if(usersSearch)qs.set('search',usersSearch);
  const data=await api('GET','/admin/users?'+qs.toString());const users=data.results||[];
  p.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px"><h2 class="page-title" style="margin:0">Пользователи (${data.total||0})</h2></div>
    <div class="card mb-16" style="padding:16px"><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
      <div style="flex:1;min-width:200px"><input type="text" class="form-input" placeholder="Поиск..." value="${esc(usersSearch)}" oninput="usersSearch=this.value;renderUsers()"></div>
      <div class="tabs">${['all','buyer','agent','developer'].map(r=>`<button class="tab-btn ${usersFilterRole===r?'active':''}" onclick="usersFilterRole='${r}';renderUsers()">${r==='all'?'Все':ROLES[r]}</button>`).join('')}</div></div></div>
    <div class="card card-flush"><div class="table-wrap"><table><thead><tr><th>Пользователь</th><th>Роль</th><th>Статус</th><th>Объекты</th><th>Дата</th><th></th></tr></thead>
    <tbody>${!users.length?'<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">👥</div><div class="empty-title">Не найдено</div></div></td></tr>':
      users.map(u=>`<tr><td><div class="user-cell"><div class="user-cell-avatar" style="background:${ROLE_COLORS[u.role]?.bg};color:${ROLE_COLORS[u.role]?.text}">${(u.name||'?')[0]}</div>
        <div><div class="user-cell-name">${esc(u.name)}</div><div class="user-cell-email">${esc(u.email)}</div></div></div></td>
        <td><span class="badge ${u.role==='admin'?'badge-red':u.role==='developer'?'badge-yellow':u.role==='agent'?'badge-green':'badge-blue'}">${ROLES[u.role]||u.role}</span></td>
        <td>${u.blocked?'<span class="badge badge-red">Блок</span> ':''}${u.verified?'<span class="badge badge-green">✓</span>':'<span class="badge badge-gray">—</span>'}</td>
        <td style="font-weight:600">${u.listings_count||0}</td><td style="font-size:13px;color:var(--text-secondary)">${fmtDate(u.created_at)}</td>
        <td><div class="btn-row"><button class="btn btn-ghost btn-sm" onclick="openEditUser('${u.user_id}','${esc(u.name)}','${esc(u.email)}','${esc(u.phone||'')}','${u.role}',${u.verified},${u.blocked})">✏️</button>
          <button class="btn btn-ghost btn-sm" style="color:${u.blocked?'var(--success)':'var(--error)'}" onclick="toggleBlock('${u.user_id}',${u.blocked})">${u.blocked?'🔓':'🔒'}</button></div></td></tr>`).join('')}
    </tbody></table></div></div>`;
  }catch(e){p.innerHTML=`<h2 class="page-title">Пользователи</h2><div class="alert alert-error">${e.status===403?'Доступ только для админов':esc(e.message||String(e))}</div>`}}

async function toggleBlock(id,isBlocked){try{await api('PUT','/admin/users/'+id,{blocked:!isBlocked});renderUsers()}catch(e){alert(e.message||JSON.stringify(e))}}
function openEditUser(id,name,email,phone,role,verified,blocked){
  $('modal-title').textContent='Редактирование';
  $('modal-body').innerHTML=`<div class="form-group"><label class="form-label">Имя</label><input class="form-input" id="edit-name" value="${name}"></div>
    <div class="form-group"><label class="form-label">Телефон</label><input class="form-input" id="edit-phone" value="${phone}"></div>
    <div class="form-group"><label class="form-label">Роль</label><select class="form-select" id="edit-role">${['buyer','agent','developer','admin'].map(r=>`<option value="${r}" ${role===r?'selected':''}>${ROLES[r]}</option>`).join('')}</select></div>
    <div style="display:flex;gap:16px;margin:12px 0 20px"><label class="checkbox-label"><input type="checkbox" id="edit-verified" ${verified?'checked':''}> Верифицирован</label>
      <label class="checkbox-label"><input type="checkbox" id="edit-blocked" ${blocked?'checked':''}> Заблокирован</label></div>
    <div class="btn-row"><button class="btn btn-primary" onclick="saveEditUser('${id}')">Сохранить</button><button class="btn btn-outline" onclick="closeModal()">Отмена</button></div>`;
  $('modal-overlay').style.display='flex'}
async function saveEditUser(id){try{await api('PUT','/admin/users/'+id,{name:$('edit-name').value,phone:$('edit-phone').value,role:$('edit-role').value,verified:$('edit-verified').checked,blocked:$('edit-blocked').checked});closeModal();renderUsers()}catch(e){alert(e.message||JSON.stringify(e))}}
function closeModal(){$('modal-overlay').style.display='none'}

// ============================================================
// LISTINGS + EDIT WITH MEDIA
// ============================================================
async function renderListings(){const p=$('page-listings');p.innerHTML='<h2 class="page-title">Объекты</h2><p class="page-subtitle">Загрузка...</p>';
  try{const sf=listingsFilterStatus==='all'?'*':listingsFilterStatus;
  const filters={status:sf};
  // Agents/developers see only their own listings
  if(currentUser?.role && currentUser.role !== 'admin') filters.ownerId = currentUser.sub;
  const data=await api('POST','/listings/query',{filters,sort:'created_at_desc',limit:50});const items=data.results||[];
  p.innerHTML=`<h2 class="page-title" style="margin-bottom:20px">Объекты (${data.total||0})</h2>
    <div class="card mb-16" style="padding:16px"><div class="tabs">${['all','active','moderation','sold'].map(s=>
      `<button class="tab-btn ${listingsFilterStatus===s?'active':''}" onclick="listingsFilterStatus='${s}';renderListings()">${s==='all'?'Все':STATUS_MAP[s]?.label||s}</button>`).join('')}</div></div>
    <div class="card card-flush"><div class="table-wrap"><table><thead><tr><th>Объект</th><th>Тип</th><th>Цена</th><th>Статус</th><th>Владелец</th><th>Дата</th><th></th></tr></thead>
    <tbody>${!items.length?'<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">🏢</div><div class="empty-title">Нет объектов</div></div></td></tr>':
      items.map(l=>`<tr><td><div style="display:flex;align-items:center;gap:10px">
        ${l.primary_photo_url?`<img src="${l.primary_photo_url}" style="width:40px;height:40px;border-radius:6px;object-fit:cover" onerror="this.outerHTML='<span style=font-size:20px>${PROPERTY_TYPES[l.property_type]?.icon||'🏠'}</span>'">`
          :`<span style="font-size:20px">${PROPERTY_TYPES[l.property_type]?.icon||'🏠'}</span>`}
        <div><div style="font-weight:600;font-size:13px">${esc(l.title_ru||l.title_uz||'—')}</div>
        <div style="font-size:12px;color:var(--text-secondary)">${l.area_total?l.area_total+'м²':''}${l.bedrooms?' · '+l.bedrooms+' комн.':''} · ${esc(l.district||'')}</div></div></div></td>
        <td><span class="badge ${l.listing_type==='sale'?'badge-green':'badge-blue'}">${LISTING_TYPES[l.listing_type]||l.listing_type}</span></td>
        <td style="font-weight:700;color:var(--primary)">${fmtPrice(l.price_usd)}${l.listing_type==='rent'?'/мес':''}</td>
        <td><span class="badge ${STATUS_MAP[l.status]?.css||'badge-gray'}">${STATUS_MAP[l.status]?.label||l.status}</span></td>
        <td style="font-size:13px">${esc(l.owner_name||'—')}</td><td style="font-size:13px;color:var(--text-secondary)">${fmtDate(l.created_at)}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="openEditListing('${l.listing_id}')">✏️</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
  }catch(e){p.innerHTML=`<h2 class="page-title">Объекты</h2><div class="alert alert-error">${esc(e.message||String(e))}</div>`}}

async function openEditListing(id){
  $('modal-title').textContent='Загрузка...';$('modal-body').innerHTML='<p>Загрузка...</p>';$('modal-overlay').style.display='flex';
  try{
    const l=await api('GET','/listings/'+id);
    const media=l.media||[];
    const isFloorPlan = m => m.type === 'floorPlan' || m.captionRu === 'floorPlan' || m.caption_ru === 'floorPlan';
    const floorPlan = media.find(isFloorPlan);
    const photos = media.filter(m => !isFloorPlan(m));
    $('modal-title').textContent='Редактирование объекта';
    $('modal-body').innerHTML=`
      <!-- FLOOR PLAN -->
      <div style="margin-bottom:16px;padding-bottom:16px;border-bottom:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <h4 style="margin:0;font-size:14px;font-weight:600">📐 Планировка</h4>
          <button class="btn btn-outline btn-sm" onclick="handleFloorPlanUpload('${id}')">📤 ${floorPlan ? 'Заменить' : 'Загрузить'}</button>
        </div>
        ${floorPlan ? `<div style="position:relative;display:inline-block">
          <img src="${floorPlan.url}" style="max-width:100%;max-height:200px;border-radius:8px;border:1px solid var(--border)">
          <button onclick="handleDeleteMedia('${floorPlan.mediaId||floorPlan.media_id}','${id}')" style="position:absolute;top:4px;right:4px;background:rgba(0,0,0,0.6);color:#fff;border:none;border-radius:50%;width:24px;height:24px;cursor:pointer;font-size:12px">✕</button>
        </div>` : '<div style="font-size:13px;color:var(--text-secondary)">Не загружена</div>'}
      </div>
      <!-- MEDIA SECTION -->
      <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h4 style="margin:0;font-size:14px;font-weight:600">📷 Фото и видео (${photos.length})</h4>
          <div style="display:flex;gap:8px;align-items:center">
            <span id="media-upload-status" style="font-size:12px;color:var(--text-secondary)"></span>
            <button class="btn btn-accent btn-sm" onclick="handleMediaUpload('${id}')">📤 Загрузить</button>
          </div>
        </div>
        ${renderMediaGallery(photos, id)}
        <div style="margin-top:8px;font-size:12px;color:var(--text-secondary)">💡 Ctrl+V — вставить изображение из буфера обмена</div>
      </div>
      <!-- DUPLICATES -->
      <div id="edit-duplicates"></div>
      <!-- FIELDS -->
      <div class="form-group"><label class="form-label">Название (RU)</label><input class="form-input" id="el-title" value="${esc(l.title_ru||'')}"></div>
      <div class="form-row form-row-2">
        <div class="form-group"><label class="form-label">Тип объекта</label><select class="form-select" id="el-proptype">${Object.entries(PROPERTY_TYPES).map(([k,v])=>`<option value="${k}" ${l.property_type===k?'selected':''}>${v.ru}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Тип сделки</label><select class="form-select" id="el-listtype">${Object.entries(LISTING_TYPES).map(([k,v])=>`<option value="${k}" ${l.listing_type===k?'selected':''}>${v}</option>`).join('')}</select></div></div>
      <div class="form-row form-row-2">
        <div class="form-group"><label class="form-label">Цена (USD)</label><input type="number" class="form-input" id="el-price" value="${l.price_usd||''}"></div>
        <div class="form-group"><label class="form-label">Статус</label><select class="form-select" id="el-status">${Object.entries(STATUS_MAP).map(([k,v])=>`<option value="${k}" ${l.status===k?'selected':''}>${v.label}</option>`).join('')}</select></div></div>
      <div class="form-row form-row-2">
        <div class="form-group"><label class="form-label">Район</label><input class="form-input" id="el-district" value="${esc(l.district||'')}"></div>
        <div class="form-group"><label class="form-label">Адрес</label><input class="form-input" id="el-address" value="${esc(l.address||'')}"></div></div>
      <div class="form-row form-row-3">
        <div class="form-group"><label class="form-label">Комнат</label><input type="number" class="form-input" id="el-bedrooms" value="${l.bedrooms||''}"></div>
        <div class="form-group"><label class="form-label">Площадь, м²</label><input type="number" class="form-input" id="el-area" value="${l.area_total||''}"></div>
        <div class="form-group"><label class="form-label">Санузлов</label><input type="number" class="form-input" id="el-bathrooms" value="${l.bathrooms||''}"></div></div>
      <div class="form-row form-row-2">
        <div class="form-group"><label class="form-label">Этаж</label><input type="number" class="form-input" id="el-floor" value="${l.floor_current||''}"></div>
        <div class="form-group"><label class="form-label">Этажей</label><input type="number" class="form-input" id="el-floors" value="${l.floor_total||''}"></div></div>
      <div class="form-row form-row-2">
        <div class="form-group"><label class="form-label">Тип здания</label><select class="form-select" id="el-building"><option value="">—</option>${['monolith','panel','brick','frame'].map(v=>`<option value="${v}" ${l.building_type===v?'selected':''}>${{monolith:'Монолит',panel:'Панель',brick:'Кирпич',frame:'Каркас'}[v]}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Состояние</label><select class="form-select" id="el-condition"><option value="">—</option>${['new','renovated','good','needs_repair','shell'].map(v=>`<option value="${v}" ${l.condition===v?'selected':''}>${{new:'Новое',renovated:'Ремонт',good:'Хорошее',needs_repair:'Треб.ремонт',shell:'Черновая'}[v]}</option>`).join('')}</select></div></div>
      <div class="form-group"><label class="form-label">ЖК / Проект</label><input class="form-input" id="el-project" value="${esc(l.project_name||'')}"></div>
      <div class="form-group"><label class="form-label">Описание</label><textarea class="form-textarea" id="el-desc" style="min-height:80px">${esc(l.description_ru||'')}</textarea></div>
      <label class="checkbox-label" style="margin-bottom:16px"><input type="checkbox" id="el-negotiable" ${l.price_negotiable?'checked':''}> Торг возможен</label>
      <div class="btn-row"><button class="btn btn-primary" onclick="saveEditListing('${id}')">Сохранить</button><button class="btn btn-outline" onclick="closeModal()">Отмена</button></div>`;
  }catch(e){$('modal-body').innerHTML=`<div class="alert alert-error">Ошибка: ${esc(e.message||String(e))}</div>`}
  // Setup paste listener & find duplicates
  setupPasteListener(id, 'media-upload-status');
  try{const listing=await api('GET','/listings/'+id);
    findDuplicates(listing).then(dupes=>{const el=$('edit-duplicates');if(!el||!dupes.length)return;
      el.innerHTML=`<div style="margin-bottom:16px;padding:12px;background:var(--warning-light);border-radius:8px;border:1px solid rgba(245,158,11,0.3)">
        <div style="font-size:13px;font-weight:600;color:var(--warning);margin-bottom:8px">⚠ Похожие объекты (${dupes.length})</div>
        ${dupes.map(d=>`<div style="font-size:12px;padding:4px 0;border-bottom:1px solid rgba(245,158,11,0.15)">
          ${esc(d.title_ru||'—')} · ${fmtPrice(d.price_usd)} · ${d.bedrooms||'?'} комн. · ${d.area_total||'?'} м²
          · <span class="badge ${STATUS_MAP[d.status]?.css||'badge-gray'}" style="font-size:10px">${STATUS_MAP[d.status]?.label||d.status}</span></div>`).join('')}</div>`})
  }catch(e){}
}

async function saveEditListing(id){
  try{await api('PUT','/listings/'+id,{titleRu:$('el-title').value||null,propertyType:$('el-proptype').value,listingType:$('el-listtype').value,
    priceUsd:Number($('el-price').value)||null,status:$('el-status').value,district:$('el-district').value||null,address:$('el-address').value||null,
    bedrooms:Number($('el-bedrooms').value)||null,areaTotal:Number($('el-area').value)||null,bathrooms:Number($('el-bathrooms').value)||null,
    floorCurrent:Number($('el-floor').value)||null,floorTotal:Number($('el-floors').value)||null,buildingType:$('el-building').value||null,
    condition:$('el-condition').value||null,projectName:$('el-project').value||null,descriptionRu:$('el-desc').value||null,priceNegotiable:$('el-negotiable').checked});
  closeModal();renderListings()}catch(e){alert('Ошибка: '+(e.message||JSON.stringify(e)))}}

// ============================================================
// WIZARD (with media upload on step 5)
// ============================================================
const WIZARD_STEPS=[{key:'type',label:'Тип'},{key:'address',label:'Адрес'},{key:'specs',label:'Характеристики'},{key:'infra',label:'Удобства'},{key:'media',label:'Медиа'},{key:'price',label:'Цена'}];

function renderWizard(){$('page-wizard').innerHTML=`<h2 class="page-title">Добавить объект</h2><p class="page-subtitle">Шаг ${wizardStep+1}/6 — ${WIZARD_STEPS[wizardStep].label}</p>
  <div class="wizard-steps">${WIZARD_STEPS.map((s,i)=>`<div class="wizard-step"><div class="wizard-step-num ${i<wizardStep?'done':i===wizardStep?'current':'pending'}">${i<wizardStep?'✓':i+1}</div>
    <div class="wizard-step-label ${i===wizardStep?'current':'default'}">${s.label}</div></div>`).join('')}</div>
  <div class="card" id="wizard-content" style="min-height:360px"></div>
  <div class="wizard-nav"><button class="btn btn-outline" onclick="wizardPrev()" ${wizardStep===0?'disabled':''}>← Назад</button>
    <div class="wizard-nav-right">${wizardStep<5?'<button class="btn btn-primary" onclick="wizardNext()">Далее →</button>'
      :'<button class="btn btn-success btn-lg" onclick="wizardPublish()">✓ Опубликовать</button>'}</div></div>`;
  renderWizardStep()}

function renderWizardStep(){const el=$('wizard-content');if(!el)return;const wf=wizardForm;
  switch(wizardStep){
    case 0:el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Тип объекта</h3>
      <div class="type-grid" style="margin-bottom:24px">${Object.entries(PROPERTY_TYPES).map(([k,v])=>`<button class="type-card ${wf.property_type===k?'selected':''}" onclick="wizardForm.property_type='${k}';renderWizardStep()"><div class="type-card-emoji">${v.icon}</div><div class="type-card-label">${v.ru}</div></button>`).join('')}</div>
      <h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Сделка</h3>
      <div class="deal-grid">${Object.entries(LISTING_TYPES).map(([k,v])=>`<button class="deal-card ${wf.listing_type===k?'selected':''}" onclick="wizardForm.listing_type='${k}';renderWizardStep()">${v}</button>`).join('')}</div>`;break;
    case 1:el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Адрес</h3>
      <div class="addr-type-btns">${['street','block','project'].map(t=>`<button class="addr-type-btn ${wf.address_type===t?'selected':''}" onclick="wizardForm.address_type='${t}';renderWizardStep()">${t==='street'?'Улица':t==='block'?'Квартал':'ЖК'}</button>`).join('')}</div>
      <div class="form-row form-row-2"><div class="form-group"><label class="form-label">Город</label><input class="form-input" value="${esc(wf.city)}" onchange="wizardForm.city=this.value"></div>
        <div class="form-group"><label class="form-label">Район</label><input class="form-input" value="${esc(wf.district)}" placeholder="Чиланзар..." onchange="wizardForm.district=this.value"></div></div>
      ${wf.address_type==='street'?`<div class="form-row form-row-3"><div class="form-group"><label class="form-label">Улица</label><input class="form-input" value="${esc(wf.street)}" onchange="wizardForm.street=this.value"></div>
        <div class="form-group"><label class="form-label">Дом</label><input class="form-input" value="${esc(wf.building_number)}" onchange="wizardForm.building_number=this.value"></div>
        <div class="form-group"><label class="form-label">Корпус</label><input class="form-input" value="${esc(wf.corpus)}" onchange="wizardForm.corpus=this.value"></div></div>`
      :wf.address_type==='block'?`<div class="form-row form-row-2"><div class="form-group"><label class="form-label">Квартал</label><input class="form-input" value="${esc(wf.block_name)}" onchange="wizardForm.block_name=this.value"></div>
        <div class="form-group"><label class="form-label">Дом</label><input class="form-input" value="${esc(wf.block_number)}" onchange="wizardForm.block_number=this.value"></div></div>`
      :`<div class="form-row form-row-2"><div class="form-group"><label class="form-label">ЖК</label><input class="form-input" value="${esc(wf.project_name)}" onchange="wizardForm.project_name=this.value"></div>
        <div class="form-group"><label class="form-label">Корпус</label><input class="form-input" value="${esc(wf.building_in_project)}" onchange="wizardForm.building_in_project=this.value"></div></div>`}
      <div class="form-group" style="max-width:200px"><label class="form-label">Квартира</label><input class="form-input" value="${esc(wf.apartment_number)}" onchange="wizardForm.apartment_number=this.value"></div>`;break;
    case 2:el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Характеристики</h3>
      <div class="form-row form-row-3"><div class="form-group"><label class="form-label">Площадь, м²</label><input type="number" class="form-input" value="${wf.area_total}" onchange="wizardForm.area_total=this.value"></div>
        <div class="form-group"><label class="form-label">Жилая</label><input type="number" class="form-input" value="${wf.area_living}" onchange="wizardForm.area_living=this.value"></div>
        <div class="form-group"><label class="form-label">Кухня</label><input type="number" class="form-input" value="${wf.area_kitchen}" onchange="wizardForm.area_kitchen=this.value"></div></div>
      <div class="form-row form-row-3"><div class="form-group"><label class="form-label">Комнат</label><input type="number" class="form-input" value="${wf.rooms}" onchange="wizardForm.rooms=this.value"></div>
        <div class="form-group"><label class="form-label">Спален</label><input type="number" class="form-input" value="${wf.bedrooms}" onchange="wizardForm.bedrooms=this.value"></div>
        <div class="form-group"><label class="form-label">Санузлов</label><input type="number" class="form-input" value="${wf.bathrooms}" onchange="wizardForm.bathrooms=this.value"></div></div>
      <div class="form-row form-row-2"><div class="form-group"><label class="form-label">Этаж</label><input type="number" class="form-input" value="${wf.floor_current}" onchange="wizardForm.floor_current=this.value"></div>
        <div class="form-group"><label class="form-label">Этажей</label><input type="number" class="form-input" value="${wf.floor_total}" onchange="wizardForm.floor_total=this.value"></div></div>
      <div class="form-row form-row-2"><div class="form-group"><label class="form-label">Тип дома</label><select class="form-select" onchange="wizardForm.building_type=this.value"><option value="">—</option>${['monolith','panel','brick','frame'].map(v=>`<option value="${v}" ${wf.building_type===v?'selected':''}>${{monolith:'Монолит',panel:'Панель',brick:'Кирпич',frame:'Каркас'}[v]}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Состояние</label><select class="form-select" onchange="wizardForm.condition=this.value"><option value="">—</option>${['new','renovated','good','needs_repair','shell'].map(v=>`<option value="${v}" ${wf.condition===v?'selected':''}>${{new:'Новое',renovated:'Ремонт',good:'Хорошее',needs_repair:'Треб.ремонт',shell:'Черновая'}[v]}</option>`).join('')}</select></div></div>
      <div class="form-row form-row-3"><div class="form-group"><label class="form-label">Год</label><input type="number" class="form-input" value="${wf.year_built}" onchange="wizardForm.year_built=this.value"></div>
        <div class="form-group"><label class="form-label">Потолки</label><input type="number" step="0.1" class="form-input" value="${wf.ceiling_height}" onchange="wizardForm.ceiling_height=this.value"></div>
        <div class="form-group"><label class="form-label">Отопление</label><select class="form-select" onchange="wizardForm.heating=this.value"><option value="">—</option>${['central','autonomous','electric','none'].map(v=>`<option value="${v}" ${wf.heating===v?'selected':''}>${{central:'Центр.',autonomous:'Автоном.',electric:'Электр.',none:'Нет'}[v]}</option>`).join('')}</select></div></div>`;break;
    case 3:el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Удобства</h3>
      <div class="amenity-grid" style="margin-bottom:24px">${AMENITIES.map(a=>`<button class="amenity-card ${wf.amenities.includes(a.key)?'selected':''}" onclick="toggleWizardAmenity('${a.key}')"><div class="amenity-emoji">${a.icon}</div><div class="amenity-label">${a.label}</div></button>`).join('')}</div>
      <div class="ai-box"><div class="ai-box-title">⭐ AI-ассистент</div><textarea class="form-textarea" placeholder="Опишите объект..." style="border-color:rgba(74,140,111,0.3)" onchange="wizardForm.ai_description=this.value">${esc(wf.ai_description)}</textarea></div>`;break;
    case 4:
      // Media step — needs listingId to upload
      if(!wizardListingId){
        el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">📷 Фото и видео</h3>
          <div class="alert alert-success" style="background:var(--warning-light);color:var(--warning)">
            ⚠ Фото можно будет загрузить после сохранения объекта (шаг 6) или через редактирование в разделе «Объекты».
          </div>
          <p style="font-size:14px;color:var(--text-secondary);margin-top:12px">Поддерживаемые форматы: JPEG, PNG, WebP, MP4. До 20 файлов, до 500 МБ каждый. Первое фото — заглавное.</p>`;
      } else {
        el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">📷 Загрузка фото</h3>
          <p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px">Объект создан. Теперь загрузите фото.</p>
          <div id="wizard-media-gallery"></div>
          <div style="margin-top:12px;display:flex;gap:8px;align-items:center">
            <button class="btn btn-accent" onclick="handleWizardMediaUpload()">📤 Выбрать файлы</button>
            <span id="wizard-upload-status" style="font-size:12px;color:var(--text-secondary)"></span>
          </div>
          <div style="margin-top:8px;font-size:12px;color:var(--text-secondary)">💡 Ctrl+V — вставить из буфера</div>`;
        loadWizardMedia();
        setupPasteListener(wizardListingId, 'wizard-upload-status');
      }
      break;
    case 5:const pt=PROPERTY_TYPES[wf.property_type]||{};
      el.innerHTML=`<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Цена и контакты</h3>
        <div class="form-row form-row-2"><div class="form-group"><label class="form-label">Цена *</label><input type="number" class="form-input" value="${wf.price_usd}" placeholder="${wf.listing_type==='rent'?'в месяц':'объекта'}" onchange="wizardForm.price_usd=this.value;renderWizardStep()"></div>
          <div class="form-group"><label class="form-label">Валюта</label><select class="form-select" onchange="wizardForm.currency=this.value">${['USD','SOM'].map(v=>`<option value="${v}" ${wf.currency===v?'selected':''}>${v==='USD'?'$ USD':'сум'}</option>`).join('')}</select></div></div>
        <label class="checkbox-label" style="margin-bottom:20px"><input type="checkbox" ${wf.price_negotiable?'checked':''} onchange="wizardForm.price_negotiable=this.checked"> Торг</label>
        <h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Контакты</h3>
        <div class="form-row form-row-2"><div class="form-group"><label class="form-label">Имя</label><input class="form-input" value="${esc(wf.contact_name)}" onchange="wizardForm.contact_name=this.value"></div>
          <div class="form-group"><label class="form-label">Телефон *</label><input class="form-input" value="${esc(wf.contact_phone)}" placeholder="+998..." onchange="wizardForm.contact_phone=this.value"></div></div>
        <div class="preview-card"><div style="font-size:14px;font-weight:600;color:var(--text-secondary);margin-bottom:12px">Превью</div>
          <div class="preview-inner"><div class="preview-thumb">${pt.icon||'🏠'}</div><div>
            <div class="preview-price">${wf.price_usd?'$'+Number(wf.price_usd).toLocaleString():'$0'}${wf.listing_type==='rent'?'/мес':''}</div>
            <div class="preview-specs">${wf.rooms?wf.rooms+'-комн.':''} ${wf.area_total?'· '+wf.area_total+' м²':''}</div>
            <div class="preview-addr">${[wf.project_name,wf.district,wf.city].filter(Boolean).join(', ')||'—'}</div></div></div></div>`;break;
  }}

async function loadWizardMedia(){
  if(!wizardListingId)return;
  try{
    const l=await api('GET','/listings/'+wizardListingId);
    const g=$('wizard-media-gallery');
    if(g)g.innerHTML=renderMediaGallery(l.media||[], wizardListingId);
  }catch(e){console.warn('loadWizardMedia:',e)}
}

async function handleWizardMediaUpload(){
  if(!wizardListingId){alert('Сначала опубликуйте объект');return}
  const input=document.createElement('input');input.type='file';input.multiple=true;input.accept='image/jpeg,image/png,image/webp,video/mp4';
  input.onchange=async()=>{
    const files=Array.from(input.files);if(!files.length)return;
    await uploadFilesWithProgress(wizardListingId, files, 'wizard-upload-status');
    loadWizardMedia();
  };input.click();
}

function toggleWizardAmenity(k){const i=wizardForm.amenities.indexOf(k);if(i>=0)wizardForm.amenities.splice(i,1);else wizardForm.amenities.push(k);renderWizardStep()}
function wizardNext(){if(wizardStep===0&&(!wizardForm.property_type||!wizardForm.listing_type))return;if(wizardStep<5){wizardStep++;renderWizard()}}
function wizardPrev(){if(wizardStep>0){wizardStep--;renderWizard()}}

async function wizardPublish(){
  if(!wizardForm.price_usd||!wizardForm.contact_phone){alert('Укажите цену и телефон');return}
  const wf=wizardForm;
  const addr=[wf.street,wf.building_number,wf.corpus,wf.block_name,wf.block_number,wf.project_name,wf.building_in_project,wf.apartment_number?'кв.'+wf.apartment_number:''].filter(Boolean).join(', ');
  try{
    const result=await api('POST','/listings',{listingType:wf.listing_type,propertyType:wf.property_type,
      titleRu:`${PROPERTY_TYPES[wf.property_type]?.ru||''} ${wf.rooms?wf.rooms+'-комн.':''} ${wf.district||wf.city}`.trim(),
      priceUsd:Number(wf.price_usd)||null,currency:wf.currency,priceNegotiable:wf.price_negotiable,
      city:wf.city,citySlug:wf.city_slug||'tashkent',district:wf.district,address:addr,
      bedrooms:Number(wf.bedrooms)||null,bathrooms:Number(wf.bathrooms)||null,
      areaTotal:Number(wf.area_total)||null,areaLiving:Number(wf.area_living)||null,areaKitchen:Number(wf.area_kitchen)||null,
      floorCurrent:Number(wf.floor_current)||null,floorTotal:Number(wf.floor_total)||null,
      buildingType:wf.building_type||null,condition:wf.condition||null,heating:wf.heating||null,
      yearBuilt:Number(wf.year_built)||null,ceilingHeight:Number(wf.ceiling_height)||null,projectName:wf.project_name||null});

    // Сохраняем listing_id для загрузки медиа
    wizardListingId=result.listing_id;

    // Показываем успех и переходим на шаг медиа
    $('success-overlay').style.display='flex';
    setTimeout(()=>{
      $('success-overlay').style.display='none';
      // Переходим на шаг медиа для загрузки фото
      wizardStep=4;
      renderWizard();
    },1500);
  }catch(e){alert('Ошибка: '+(e.message||JSON.stringify(e)))}}

// ============================================================
// SETTINGS
// ============================================================
function renderSettings(){$('page-settings').innerHTML=`<h2 class="page-title" style="margin-bottom:24px">Настройки</h2><div class="grid-2">
  <div class="card"><h3 style="font-size:16px;font-weight:600;margin-bottom:16px">AI-провайдеры</h3>
    <div class="form-group"><label class="form-label">Primary</label><select class="form-select"><option>GLM / z.ai</option><option>Kimi K2.5</option><option>MiniMax</option><option>GPT-4o-mini</option></select></div>
    <div style="padding:10px 14px;background:var(--bg);border-radius:8px;font-size:13px;font-family:monospace">GLM → Kimi → MiniMax → GPT-4o-mini</div></div>
  <div class="card"><h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Система</h3>
    <div class="monitor-row"><span class="monitor-label">API</span><span class="monitor-value" id="settings-health">...</span></div>
    <div class="monitor-row"><span class="monitor-label">Cognito</span><span class="monitor-value" style="font-size:11px;font-family:monospace">${POOL_ID}</span></div>
    <div class="monitor-row"><span class="monitor-label">Пользователь</span><span class="monitor-value">${currentUser?.email||'—'}</span></div>
    <div class="monitor-row"><span class="monitor-label">Роль</span><span class="monitor-value">${ROLES[currentUser?.role]||'—'}</span></div></div></div>`;
  fetch(API+'/health').then(r=>r.json()).then(d=>{const el=$('settings-health');if(el)el.innerHTML=`<span style="color:var(--success)">✅ ${d.status}</span>`}).catch(()=>{const el=$('settings-health');if(el)el.innerHTML='<span style="color:var(--error)">❌</span>'})}
