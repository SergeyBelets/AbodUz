const API = 'https://api.ubdoz.unilayer.solutions';
const GEMINI_KEY = 'AIzaSyBEJ0G6D240Kpgsk6fZX2B9_QlnswVx5Hk';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';
const MAPS_KEY = 'AIzaSyA2E4EsPWp1tfS2isORQtCduUbsZXjaFP8';
let currentPage = 1;
let galleryIndex = 0;
let galleryMedia = [];

async function checkHealth() {
  const el = document.getElementById('apiStatus');
  try { const r = await fetch(API+'/health'); const d = await r.json(); el.textContent=`API: ${d.status} | DB: ${d.database}`; el.className='api-status api-ok'; }
  catch(e) { el.textContent='API: offline'; el.className='api-status api-err'; }
}

// Gemini AI search
async function parseSearchWithAI(query) {
  if (!query || query.length < 5) return null;
  try {
    const prompt = `Разбери запрос на фильтры недвижимости Узбекистана. Верни ТОЛЬКО JSON без markdown.
{"propertyType":"apartment|house|villa|commercial|land|newbuild","listingType":"sale|rent","priceMin":число,"priceMax":число,"bedroomsMin":число,"district":"район"}
Пропусти отсутствующие. Районы: Юнусабад, Чиланзар, Мирзо Улугбек, Яшнабад, Мирабад, Шайхантахур, Алмазар, Учтепа, Сергели, Яккасарай, Бектемир.
Запрос: "${query}"`;
    const r = await fetch(GEMINI_URL+'?key='+GEMINI_KEY, { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({contents:[{parts:[{text:prompt}]}]}) });
    const d = await r.json();
    const text = d.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const m = text.match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : null;
  } catch(e) { console.warn('Gemini:', e); return null; }
}

function getFilters() {
  const filters = {};
  const pt = document.getElementById('propertyType').value;
  const lt = document.getElementById('listingType').value;
  const pMin = document.getElementById('priceMin').value;
  const pMax = document.getElementById('priceMax').value;
  const beds = document.getElementById('bedroomsMin').value;
  if (pt) filters.propertyType = [pt];
  if (lt) filters.listingType = lt;
  if (pMin || pMax) { filters.priceUSD = {}; if (pMin) filters.priceUSD.min = Number(pMin); if (pMax) filters.priceUSD.max = Number(pMax); }
  if (beds) filters.bedrooms = { min: Number(beds) };
  filters['location.citySlug'] = 'tashkent';
  return filters;
}

function applyAIFilters(ai) {
  if (!ai) return;
  if (ai.propertyType) document.getElementById('propertyType').value = ai.propertyType;
  if (ai.listingType) document.getElementById('listingType').value = ai.listingType;
  if (ai.priceMin) document.getElementById('priceMin').value = ai.priceMin;
  if (ai.priceMax) document.getElementById('priceMax').value = ai.priceMax;
  if (ai.bedroomsMin) document.getElementById('bedroomsMin').value = ai.bedroomsMin;
}

async function searchListings(page) {
  currentPage = page || 1;
  const status = document.getElementById('status');
  const grid = document.getElementById('grid');
  const pagination = document.getElementById('pagination');
  status.style.display = 'block'; grid.innerHTML = ''; pagination.innerHTML = '';

  const searchInput = document.getElementById('searchInput').value.trim();
  if (searchInput && currentPage === 1) {
    status.textContent = '🤖 Анализирую запрос...';
    const ai = await parseSearchWithAI(searchInput);
    if (ai) {
      applyAIFilters(ai);
      const parts = [];
      if (ai.propertyType) parts.push(typeLabel(ai.propertyType));
      if (ai.listingType) parts.push(ai.listingType === 'rent' ? 'аренда' : 'продажа');
      if (ai.priceMax) parts.push('до $' + Number(ai.priceMax).toLocaleString());
      if (ai.bedroomsMin) parts.push('от ' + ai.bedroomsMin + ' комн.');
      if (ai.district) parts.push(ai.district);
      if (parts.length) document.getElementById('resultsTitle').textContent = '🤖 ' + parts.join(' · ');
    }
  }

  status.textContent = 'Поиск...';
  try {
    const r = await fetch(API + '/listings/query', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({filters:getFilters(), limit:12, page:currentPage, sort:document.getElementById('sortBy').value}) });
    const d = await r.json();
    if (!document.getElementById('resultsTitle').textContent.startsWith('🤖')) document.getElementById('resultsTitle').textContent = 'Объявления';
    document.getElementById('resultsCount').textContent = d.total > 0 ? `${d.total} найдено` : '';
    if (!d.results?.length) { status.textContent = 'Ничего не найдено.'; return; }
    status.style.display = 'none';
    grid.innerHTML = d.results.map(renderCard).join('');
    renderPagination(d.page, d.totalPages);
  } catch(e) { status.textContent = 'Ошибка: ' + e.message; }
}

function renderCard(l) {
  const title = l.title_ru || l.title_uz || l.title_en || 'Объект';
  const price = l.price_usd ? '$' + Number(l.price_usd).toLocaleString('ru-RU') : 'Цена по запросу';
  const badge = l.listing_type === 'rent' ? '<span class="card-badge badge-rent">Аренда</span>' : '<span class="card-badge badge-sale">Продажа</span>';
  const photo = l.primary_photo_url
    ? `<img src="${l.primary_photo_url}" alt="${escHtml(title)}" loading="lazy">`
    : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:48px;color:#ccc">🏠</div>';
  const meta = [l.bedrooms?`🛏 ${l.bedrooms} комн.`:'', l.area_total?`📐 ${l.area_total} м²`:'',
    l.floor_current?`🏢 ${l.floor_current}${l.floor_total?'/'+l.floor_total:''} эт.`:'', l.bathrooms?`🚿 ${l.bathrooms}`:''
  ].filter(Boolean).map(s=>`<span>${s}</span>`).join('');
  const loc = [l.district||l.city, l.nearest_metro_station?`🚇 ${l.nearest_metro_station} (${l.nearest_metro_distance_m}м)`:''
  ].filter(Boolean).join(' · ');
  return `<div class="card" onclick="viewListing('${l.listing_id}')"><div class="card-img">${badge}${photo}</div>
    <div class="card-body"><h3>${escHtml(title)}</h3>
    <div class="card-price">${price}${l.price_negotiable?'<span class="negotiable">торг</span>':''}</div>
    <div class="card-meta">${meta}</div><div class="card-location">📍 ${escHtml(loc)}</div></div></div>`;
}

function renderPagination(page, totalPages) {
  if (totalPages <= 1) return;
  const el = document.getElementById('pagination'); let html = '';
  html += `<button ${page<=1?'disabled':''} onclick="searchListings(${page-1})">←</button>`;
  for (let i=1; i<=totalPages&&i<=10; i++) html += `<button class="${i===page?'active':''}" onclick="searchListings(${i})">${i}</button>`;
  html += `<button ${page>=totalPages?'disabled':''} onclick="searchListings(${page+1})">→</button>`;
  el.innerHTML = html;
}

// ============================================================
// DETAIL VIEW — gallery with arrows, floor plan, map
// ============================================================
async function viewListing(id) {
  const modal = document.getElementById('modal');
  const body = document.getElementById('modalBody');
  modal.classList.add('open');
  body.innerHTML = '<div class="status">Загрузка...</div>';
  try { const r = await fetch(API+'/listings/'+id); const l = await r.json(); body.innerHTML = renderDetail(l); initMap(l); }
  catch(e) { body.innerHTML = `<div class="status">Ошибка: ${e.message}</div>`; }
}

function galleryNav(dir) {
  galleryIndex = (galleryIndex + dir + galleryMedia.length) % galleryMedia.length;
  const img = document.getElementById('detail-main-img');
  const counter = document.getElementById('gallery-counter');
  if (img) img.src = galleryMedia[galleryIndex].url;
  if (counter) counter.textContent = `${galleryIndex + 1} / ${galleryMedia.length}`;
  // Highlight active thumb
  document.querySelectorAll('.gallery-thumb').forEach((t, i) => {
    t.style.borderColor = i === galleryIndex ? 'var(--accent)' : 'transparent';
  });
}

function galleryGoTo(idx) {
  galleryIndex = idx;
  galleryNav(0);
}

function renderDetail(l) {
  const title = l.title_ru||l.title_uz||l.title_en||'Объект';
  const price = l.price_usd ? '$'+Number(l.price_usd).toLocaleString('ru-RU') : 'Цена по запросу';
  const desc = l.description_ru||l.description_uz||l.description_en||'';

  const allMedia = (l.media||[]).filter(m=>m.mediaId||m.media_id);
  const isFloorPlan = m => m.type === 'floorPlan' || m.captionRu === 'floorPlan' || m.caption_ru === 'floorPlan';
  const floorPlan = allMedia.find(isFloorPlan);
  const photos = allMedia.filter(m => !isFloorPlan(m));
  galleryMedia = photos;
  galleryIndex = 0;
  // Find primary index
  const primaryIdx = photos.findIndex(m => m.isPrimary || m.is_primary);
  if (primaryIdx > 0) galleryIndex = primaryIdx;

  // Floor plan section
  let floorPlanHtml = '';
  if (floorPlan) {
    floorPlanHtml = `<div class="detail-section">
      <h4>Планировка</h4>
      <div style="border-radius:10px;overflow:hidden;border:1px solid var(--border)">
        <img src="${floorPlan.url}" style="width:100%;max-height:400px;object-fit:contain;display:block;background:#f9f9f9"
          onerror="this.parentElement.parentElement.style.display='none'">
      </div>
    </div>`;
  }

  // Photo gallery with arrows
  let galleryHtml = '';
  if (photos.length > 0) {
    const current = photos[galleryIndex];
    galleryHtml = `<div class="detail-section">
      <div style="position:relative;border-radius:10px;overflow:hidden;background:#000;margin-bottom:8px">
        <img id="detail-main-img" src="${current.url}" style="width:100%;max-height:420px;object-fit:contain;display:block"
          onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1 1%22><rect fill=%22%23222%22 width=%221%22 height=%221%22/></svg>'">
        ${photos.length > 1 ? `
          <button onclick="galleryNav(-1)" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,0.6);color:#fff;border:none;border-radius:50%;width:36px;height:36px;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center">‹</button>
          <button onclick="galleryNav(1)" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,0.6);color:#fff;border:none;border-radius:50%;width:36px;height:36px;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center">›</button>
          <div id="gallery-counter" style="position:absolute;bottom:8px;right:12px;background:rgba(0,0,0,0.6);color:#fff;padding:2px 10px;border-radius:12px;font-size:12px;font-weight:600">${galleryIndex + 1} / ${photos.length}</div>
        ` : ''}
      </div>
      ${photos.length > 1 ? `<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px">
        ${photos.map((m, i) => `<img class="gallery-thumb" src="${m.thumbnailUrl||m.url}"
          style="width:64px;height:48px;object-fit:cover;border-radius:6px;cursor:pointer;border:2px solid ${i===galleryIndex?'var(--accent)':'transparent'};flex-shrink:0"
          onclick="galleryGoTo(${i})" onerror="this.style.display='none'">`).join('')}
      </div>` : ''}
    </div>`;
  }

  const info = [['Тип',typeLabel(l.property_type)],['Сделка',l.listing_type==='rent'?'Аренда':'Продажа'],
    ['Комнаты',l.bedrooms],['Ванные',l.bathrooms],['Площадь общ.',l.area_total?l.area_total+' м²':null],
    ['Площадь жил.',l.area_living?l.area_living+' м²':null],['Кухня',l.area_kitchen?l.area_kitchen+' м²':null],
    ['Этаж',l.floor_current?`${l.floor_current}/${l.floor_total||'?'}`:null],['Тип дома',buildingLabel(l.building_type)],
    ['Состояние',conditionLabel(l.condition)],['Отделка',finishLabel(l.finish)],['Отопление',heatingLabel(l.heating)],
    ['Год постройки',l.year_built],['Потолки',l.ceiling_height?l.ceiling_height+' м':null],
    ['Лифт',l.has_elevator===true?'Да':l.has_elevator===false?'Нет':null],
    ['Парковка',l.has_parking===true?'Да':l.has_parking===false?'Нет':null],
    ['Мебель',l.has_furniture===true?'Да':l.has_furniture===false?'Нет':null]].filter(([,v])=>v!=null);
  const tags = (l.ai_tags||[]).map(t=>`<span class="detail-tag">${escHtml(t)}</span>`).join('');
  const poi = (l.poi||[]).filter(p=>p.poiType).map(p=>`<span>${poiIcon(p.poiType)} ${escHtml(p.name)} — ${p.distanceM}м</span>`).join('');

  return `<h2 class="detail-title">${escHtml(title)}</h2>
    <div class="detail-price">${price}${l.price_negotiable?' <span style="font-size:0.5em;color:var(--text2)">(торг)</span>':''}</div>
    ${floorPlanHtml}
    ${galleryHtml}
    <div class="detail-section"><div class="card-location" style="font-size:1em;margin-bottom:12px">
      📍 ${escHtml([l.address,l.district,l.city].filter(Boolean).join(', '))}
      ${l.nearest_metro_station?`<br>🚇 ${escHtml(l.nearest_metro_station)} (${l.nearest_metro_distance_m}м)`:''}</div></div>
    <div class="detail-section"><h4>Характеристики</h4><div class="detail-grid">
      ${info.map(([k,v])=>`<span class="label">${k}</span><span class="value">${v}</span>`).join('')}</div></div>
    ${desc?`<div class="detail-section"><h4>Описание</h4><p class="detail-desc">${escHtml(desc)}</p></div>`:''}
    ${tags?`<div class="detail-section"><h4>Теги</h4><div class="detail-tags">${tags}</div></div>`:''}
    ${poi?`<div class="detail-section"><h4>Рядом</h4><div class="detail-poi">${poi}</div></div>`:''}
    ${l.project_name?`<div class="detail-section"><h4>ЖК</h4><p>${escHtml(l.project_name)}</p></div>`:''}
    <div class="detail-section"><h4>На карте</h4><div id="detail-map" style="height:250px;border-radius:10px;background:#e5e7eb"></div></div>`;
}

// ============================================================
// GOOGLE MAPS — geocode address and show marker
// ============================================================
function initMap(listing) {
  const mapEl = document.getElementById('detail-map');
  if (!mapEl || typeof google === 'undefined') return;

  const address = [listing.address, listing.district, listing.city || 'Tashkent', 'Uzbekistan'].filter(Boolean).join(', ');
  const geocoder = new google.maps.Geocoder();

  geocoder.geocode({ address }, (results, status) => {
    let center = { lat: 41.311, lng: 69.279 }; // Ташкент по умолчанию
    let zoom = 12;

    if (status === 'OK' && results[0]) {
      center = results[0].geometry.location;
      zoom = 16;
    }

    const map = new google.maps.Map(mapEl, { center, zoom, mapTypeControl: false, streetViewControl: false, fullscreenControl: false });
    new google.maps.Marker({ map, position: center, title: listing.title_ru || 'Объект' });
  });
}

// Keyboard navigation
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'ArrowLeft' && galleryMedia.length > 1) galleryNav(-1);
  if (e.key === 'ArrowRight' && galleryMedia.length > 1) galleryNav(1);
});

function closeModal() { document.getElementById('modal').classList.remove('open'); galleryMedia = []; galleryIndex = 0; }
function escHtml(s) { if(!s)return''; const d=document.createElement('div'); d.textContent=String(s); return d.innerHTML; }
function typeLabel(t) { return {apartment:'Квартира',house:'Дом',villa:'Вилла',commercial:'Коммерция',land:'Участок',newbuild:'Новострой'}[t]||t; }
// i18n-aware label helpers
function typeLabelI(k) { return t('type.' + k, typeLabel(k)); }
function buildingLabelI(k) { return k ? t('building.' + k, buildingLabel(k)) : null; }
function conditionLabelI(k) { return k ? t('condition.' + k, conditionLabel(k)) : null; }
function heatingLabelI(k) { return k ? t('heating.' + k, heatingLabel(k)) : null; }

function typeLabel(v) { return {apartment:'Квартира',house:'Дом',villa:'Вилла',commercial:'Коммерция',land:'Участок',newbuild:'Новострой'}[v]||v; }
function buildingLabel(v) { return {monolith:'Монолит',panel:'Панель',brick:'Кирпич',frame:'Каркас'}[v]||null; }
function conditionLabel(v) { return {new:'Новый',renovated:'С ремонтом',good:'Хорошее',needs_repair:'Треб. ремонт',shell:'Черновая'}[v]||null; }
function finishLabel(v) { return {full:'Полная',white_box:'Белый короб',shell:'Черновая'}[v]||null; }
function heatingLabel(v) { return {central:'Центральное',autonomous:'Автономное',electric:'Электрическое',none:'Нет'}[v]||null; }
function poiIcon(v) { return {school:'🏫',kindergarten:'👶',hospital:'🏥',mall:'🛒',park:'🌳',mosque:'🕌',market:'🏪',university:'🎓'}[v]||'📍'; }

// Get listing title in current language
function listingTitle(l) {
  const lang = getLang();
  if (lang === 'uz' && l.title_uz) return l.title_uz;
  if (lang === 'en' && l.title_en) return l.title_en;
  return l.title_ru || l.title_uz || l.title_en || t('not_found');
}
function listingDesc(l) {
  const lang = getLang();
  if (lang === 'uz' && l.description_uz) return l.description_uz;
  if (lang === 'en' && l.description_en) return l.description_en;
  return l.description_ru || l.description_uz || l.description_en || '';
}

// Init
(function(){
  const ls = document.getElementById('lang-switcher');
  if (ls) ls.innerHTML = renderLangSwitcher();
  document.addEventListener('langchange', () => {
    const ls2 = document.getElementById('lang-switcher'); if (ls2) ls2.innerHTML = renderLangSwitcher();
    searchListings();
  });
})();
checkHealth();
searchListings();
