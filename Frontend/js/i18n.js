/* UBDOZ i18n — [ru, uz, en, tg] */
const T={
// Common
app_tagline:      ['Поиск недвижимости в Узбекистане','Oʻzbekistonda koʻchmas mulk qidirish','Real Estate Search in Uzbekistan','Ҷустуҷӯи амволи ғайриманқул дар Ӯзбекистон'],
login:            ['Войти','Kirish','Sign In','Даромадан'],
login_title:      ['Вход в UBDOZ','UBDOZga kirish','Sign In to UBDOZ','Ворид ба UBDOZ'],
register:         ['Зарегистрироваться','Roʻyxatdan oʻtish','Sign Up','Бақайдгирӣ'],
register_title:   ['Регистрация','Roʻyxatdan oʻtish','Registration','Бақайдгирӣ'],
email:            ['Email','Email','Email','Email'],
password:         ['Пароль','Parol','Password','Рамз'],
confirm_pass:     ['Подтвердите пароль','Parolni tasdiqlang','Confirm password','Тасдиқи рамз'],
name:             ['Имя','Ism','Name','Ном'],
phone:            ['Телефон','Telefon','Phone','Телефон'],
role:             ['Роль','Rol','Role','Нақш'],
no_account:       ['Нет аккаунта?','Akkaunt yoʻqmi?','No account?','Аккаунт надоред?'],
has_account:      ['Уже есть аккаунт?','Akkauntingiz bormi?','Have an account?','Аккаунт доред?'],
hint:             ['Введите email и пароль аккаунта UBDOZ','UBDOZ email va parolini kiriting','Enter your UBDOZ credentials','Email ва рамзи UBDOZ-ро ворид кунед'],
fill_all:         ['Заполните все поля','Barcha maydonlarni toʻldiring','Fill all fields','Ҳама майдонҳоро пур кунед'],
wrong_creds:      ['Неверный email или пароль','Email yoki parol notoʻgʻri','Wrong email or password','Email ё рамзи нодуруст'],
pass_min8:        ['Пароль минимум 8 символов','Parol kamida 8 belgi','Password min 8 characters','Рамз ҳадди ақал 8 аломат'],
pass_mismatch:    ['Пароли не совпадают','Parollar mos emas','Passwords don\'t match','Рамзҳо мувофиқ нестанд'],
confirm_email:    ['Подтвердите email','Emailni tasdiqlang','Confirm email','Emailро тасдиқ кунед'],
code_sent:        ['Код отправлен на','Kod yuborildi:','Code sent to','Рамз фиристода шуд ба'],
enter_code:       ['Код подтверждения','Tasdiqlash kodi','Confirmation code','Рамзи тасдиқ'],
confirm:          ['Подтвердить','Tasdiqlash','Confirm','Тасдиқ'],
logging_in:       ['Вход...','Kirish...','Signing in...','Даромадан...'],
creating:         ['Создание...','Yaratilmoqda...','Creating...','Эҷод мешавад...'],
sdk_missing:      ['SDK не загружен','SDK yuklanmagan','SDK not loaded','SDK бор нашуд'],
email_not_confirmed:['Email не подтверждён','Email tasdiqlanmagan','Email not confirmed','Email тасдиқ нашуд'],
user_not_found:   ['Пользователь не найден','Foydalanuvchi topilmadi','User not found','Корбар ёфт нашуд'],
change_password:  ['Нужна смена пароля','Parolni oʻzgartirish kerak','Password change required','Тағйири рамз лозим'],
email_exists:     ['Email уже зарегистрирован','Bu email roʻyxatdan oʻtgan','Email already registered','Email аллакай сабтшуда'],
back_to_login:    ['К входу','Kirishga','To login','Ба даромадгоҳ'],
// Roles
buyer:            ['Покупатель','Xaridor','Buyer','Харидор'],
agent:            ['Агент','Agent','Agent','Агент'],
developer:        ['Застройщик','Quruvchi','Developer','Созанда'],
admin:            ['Админ','Admin','Admin','Админ'],
buyer_desc:       ['Покупатель — ищу недвижимость','Xaridor — mulk qidiraman','Buyer — looking for property','Харидор — амвол меҷӯям'],
agent_desc:       ['Агент — размещаю объекты','Agent — eʼlon joylashtiraman','Agent — posting listings','Агент — эълон мегузорам'],
developer_desc:   ['Застройщик — продаю проекты','Quruvchi — loyihalar sotaman','Developer — selling projects','Созанда — лоиҳа мефурӯшам'],
// Nav
dashboard:        ['Дашборд','Boshqaruv paneli','Dashboard','Панели идора'],
moderation:       ['Модерация','Moderatsiya','Moderation','Модератсия'],
users:            ['Пользователи','Foydalanuvchilar','Users','Корбарон'],
listings:         ['Объекты','Obyektlar','Listings','Объектҳо'],
add_listing:      ['Добавить объект','Obyekt qoʻshish','Add Listing','Илова кардан'],
settings:         ['Настройки','Sozlamalar','Settings','Танзимот'],
logout:           ['Выйти','Chiqish','Logout','Баромадан'],
// Property types
apartment:        ['Квартира','Kvartira','Apartment','Квартира'],
house:            ['Дом','Uy','House','Хона'],
villa:            ['Вилла','Villa','Villa','Вилла'],
commercial:       ['Коммерческая','Tijorat','Commercial','Тиҷоратӣ'],
land:             ['Участок','Yer','Land','Замин'],
newbuild:         ['Новостройка','Yangi qurilish','New Build','Бинои нав'],
// Deals
sale:             ['Продажа','Sotish','Sale','Фурӯш'],
rent:             ['Аренда','Ijara','Rent','Иҷора'],
// Statuses
draft:            ['Черновик','Qoralama','Draft','Лоиҳа'],
on_moderation:    ['На модерации','Moderatsiyada','In Review','Дар модератсия'],
active:           ['Активно','Faol','Active','Фаъол'],
sold:             ['Продано','Sotilgan','Sold','Фурӯхташуда'],
archived:         ['Архив','Arxiv','Archived','Архив'],
rejected:         ['Отклонено','Rad etilgan','Rejected','Радшуда'],
// Search
search_placeholder:['Квартира в Ташкенте до $80,000...','Toshkentda kvartira $80,000 gacha...','Apartment in Tashkent under $80,000...','Квартира дар Тошканд то $80,000...'],
property_type:    ['Тип объекта','Obyekt turi','Property type','Навъи объект'],
deal_type:        ['Тип сделки','Bitim turi','Deal type','Навъи муомила'],
price_from:       ['Цена от $','Narxdan $','Price from $','Нарх аз $'],
price_to:         ['до $','gacha $','to $','то $'],
rooms_from:       ['Комнат от','Xonadan','Rooms from','Хонаҳо аз'],
btn_search:       ['Найти','Qidirish','Search','Ҷустуҷӯ'],
sort_new:         ['Новые','Yangi','Newest','Нав'],
sort_cheap:       ['Дешевле','Arzon','Cheapest','Арзон'],
sort_expensive:   ['Дороже','Qimmat','Expensive','Қимат'],
sort_area:        ['Больше площадь','Katta maydon','Largest','Масоҳати калон'],
results:          ['Объявления','Eʼlonlar','Listings','Эълонҳо'],
found:            ['найдено','topildi','found','ёфт шуд'],
nothing_found:    ['Ничего не найдено. Попробуйте изменить фильтры.','Hech narsa topilmadi.','Nothing found. Try different filters.','Чизе ёфт нашуд.'],
ai_analyzing:     ['🤖 Анализирую запрос...','🤖 Tahlil qilinmoqda...','🤖 Analyzing...','🤖 Таҳлили дархост...'],
// Detail
characteristics:  ['Характеристики','Xususiyatlar','Characteristics','Хусусиятҳо'],
description:      ['Описание','Tavsif','Description','Тавсиф'],
floor_plan:       ['Планировка','Rejalashtirish','Floor Plan','Нақшаи ошёна'],
on_map:           ['На карте','Xaritada','On Map','Дар харита'],
nearby:           ['Рядом','Yaqinida','Nearby','Дар наздикӣ'],
tags:             ['Теги','Teglar','Tags','Тегҳо'],
price_request:    ['Цена по запросу','Narx soʻrov boʻyicha','Price on request','Нарх аз рӯи дархост'],
negotiable:       ['торг','savdo','negotiable','савдо'],
rooms:            ['комн.','xona','rooms','хона'],
floor:            ['эт.','qavat','fl.','ошёна'],
type:             ['Тип','Turi','Type','Навъ'],
deal:             ['Сделка','Bitim','Deal','Муомила'],
rooms_label:      ['Комнаты','Xonalar','Rooms','Хонаҳо'],
bathrooms:        ['Ванные','Hammom','Bathrooms','Ҳаммом'],
area_total:       ['Площадь общ.','Umumiy maydon','Total area','Масоҳати умумӣ'],
area_living:      ['Площадь жил.','Yashash maydoni','Living area','Масоҳати зистӣ'],
kitchen:          ['Кухня','Oshxona','Kitchen','Ошхона'],
floor_label:      ['Этаж','Qavat','Floor','Ошёна'],
building_type:    ['Тип дома','Uy turi','Building','Навъи бино'],
condition:        ['Состояние','Holati','Condition','Ҳолат'],
heating:          ['Отопление','Isitish','Heating','Гармкунӣ'],
year_built:       ['Год постройки','Qurilgan yili','Year built','Соли сохтмон'],
ceilings:         ['Потолки','Shiftlar','Ceilings','Шифтҳо'],
elevator:         ['Лифт','Lift','Elevator','Лифт'],
parking:          ['Парковка','Avtoturargoh','Parking','Паркинг'],
furniture:        ['Мебель','Mebel','Furniture','Мебел'],
monolith:         ['Монолит','Monolit','Monolith','Монолит'],
panel:            ['Панель','Panel','Panel','Панел'],
brick:            ['Кирпич','Gʻisht','Brick','Хишт'],
frame:            ['Каркас','Karkasli','Frame','Каркас'],
cond_new:         ['Новое','Yangi','New','Нав'],
renovated:        ['С ремонтом','Taʼmirlangan','Renovated','Таъмиршуда'],
good:             ['Хорошее','Yaxshi','Good','Хуб'],
needs_repair:     ['Треб. ремонт','Taʼmir talab','Needs repair','Таъмир лозим'],
shell:            ['Черновая','Qora pardoz','Shell','Бепардоз'],
central:          ['Центральное','Markaziy','Central','Марказӣ'],
autonomous:       ['Автономное','Avtonom','Autonomous','Мустақил'],
electric:         ['Электрическое','Elektr','Electric','Барқӣ'],
none:             ['Нет','Yoʻq','None','Нест'],
// Amenities
pool:['Бассейн','Basseyn','Pool','Ҳавз'],gym:['Спортзал','Sport zal','Gym','Толори варзиш'],playground:['Дет. площадка','Bolalar maydoni','Playground','Майдонча'],
concierge:['Консьерж','Konsyerj','Concierge','Консерж'],security:['Охрана','Qoʻriqlash','Security','Муҳофизат'],
garden:['Двор/сад','Hovli/bogʻ','Garden','Ҳавлӣ/боғ'],balcony:['Балкон','Balkon','Balcony','Балкон'],
ac:['Кондиционер','Konditsioner','AC','Кондитсионер'],internet:['Интернет','Internet','Internet','Интернет'],gas:['Газ','Gaz','Gas','Газ'],
// Dashboard
on_mod:['На модерации','Moderatsiyada','In Review','Дар модератсия'],active_count:['Активных','Faol','Active','Фаъол'],
total_users:['Пользователей','Foydalanuvchilar','Users','Корбарон'],total_listings:['Всего объектов','Jami obyektlar','Total','Ҳамаи объектҳо'],
by_roles:['По ролям','Rollar boʻyicha','By roles','Аз рӯи нақш'],by_status:['По статусам','Statuslar boʻyicha','By statuses','Аз рӯи вазъият'],
recent:['Последние','Soʻnggi','Recent','Охирин'],no_listings:['Нет объектов','Obyektlar yoʻq','No listings','Объектҳо нест'],
// Moderation
approve:['Одобрить','Tasdiqlash','Approve','Тасдиқ'],reject:['Отклонить','Rad etish','Reject','Рад'],
reason:['Причина:','Sabab:','Reason:','Сабаб:'],all_clear:['Всё проверено!','Hammasi tekshirildi!','All clear!','Ҳама тафтиш шуд!'],
awaiting:['ожидают проверки','tekshiruvda','awaiting review','дар интизор'],similar:['Похожие объекты','Oʻxshash obyektlar','Similar','Монанд'],
// Wizard
step:['Шаг','Qadam','Step','Қадам'],wiz_type:['Тип','Turi','Type','Навъ'],wiz_address:['Адрес','Manzil','Address','Суроға'],
wiz_specs:['Характеристики','Xususiyatlar','Specs','Хусусият'],wiz_amenities:['Удобства','Qulayliklar','Amenities','Имконот'],
wiz_media:['Медиа','Media','Media','Медиа'],wiz_price:['Цена','Narx','Price','Нарх'],
city:['Город','Shahar','City','Шаҳр'],district:['Район','Tuman','District','Ноҳия'],street:['Улица','Koʻcha','Street','Кӯча'],
building:['Дом','Uy','Building','Бино'],block:['Квартал','Mavze','Block','Маҳалла'],complex:['ЖК','TK','Complex','МК'],
apt:['Квартира','Kvartira','Apartment','Квартира'],area:['Площадь, м²','Maydon, m²','Area, m²','Масоҳат, м²'],
living:['Жилая','Yashash','Living','Зистӣ'],bedrooms:['Спален','Yotoqxonalar','Bedrooms','Хобгоҳ'],bath:['Санузлов','Hammomlar','Bathrooms','Ҳаммом'],
floors_total:['Этажей','Qavatlar','Floors','Ошёнаҳо'],year:['Год','Yil','Year','Сол'],
price_field:['Цена','Narx','Price','Нарх'],currency:['Валюта','Valyuta','Currency','Асъор'],
contacts:['Контакты','Kontaktlar','Contacts','Тамос'],preview:['Превью','Koʻrish','Preview','Пешнамоиш'],
publish:['Опубликовать','Eʼlon qilish','Publish','Нашр'],
fill_price:['Укажите цену и телефон','Narx va telefonni kiriting','Enter price and phone','Нарх ва телефонро ворид кунед'],
published:['Объект отправлен на модерацию!','Obyekt moderatsiyaga yuborildi!','Sent for review!','Ба модератсия фиристода шуд!'],
published_desc:['Вы получите уведомление о результате.','Natija haqida xabar olasiz.','You\'ll be notified.','Шумо хабар мегиред.'],
// Media
photos:['Фото и видео','Foto va video','Photos & Videos','Фото ва видео'],primary:['Главное','Asosiy','Primary','Асосӣ'],
paste_hint:['Ctrl+V — вставить из буфера','Ctrl+V — buferdan','Ctrl+V — paste','Ctrl+V — аз буфер'],
not_uploaded:['Не загружена','Yuklanmagan','Not uploaded','Нашуда'],replace:['Заменить','Almashtirish','Replace','Иваз'],
set_primary:['Сделать главным','Asosiy qilish','Set primary','Асосӣ кардан'],
delete_confirm:['Удалить фото?','Oʻchirish?','Delete?','Нест кардан?'],
choose_files:['Выбрать файлы','Fayllar tanlash','Choose files','Интихоб'],
upload:['Загрузить','Yuklash','Upload','Боргузорӣ'],uploaded:['загружено','yuklandi','uploaded','боргузорӣ шуд'],
errors:['ошибок','xatolar','errors','хатогӣ'],uploading:['Загрузка','Yuklanmoqda','Uploading','Боргузорӣ'],
// Users
search:['Поиск...','Qidirish...','Search...','Ҷустуҷӯ...'],all:['Все','Hammasi','All','Ҳама'],
user:['Пользователь','Foydalanuvchi','User','Корбар'],status:['Статус','Status','Status','Вазъият'],
date:['Дата','Sana','Date','Сана'],verified:['Верифицирован','Tasdiqlangan','Verified','Тасдиқшуда'],
blocked:['Заблокирован','Bloklangan','Blocked','Блокшуда'],admin_only:['Только для админов','Faqat adminlar','Admin only','Танҳо админ'],
editing:['Редактирование','Tahrirlash','Editing','Таҳрир'],
save:['Сохранить','Saqlash','Save','Нигоҳ доштан'],cancel:['Отмена','Bekor','Cancel','Бекор'],
back:['Назад','Orqaga','Back','Бозгашт'],next:['Далее','Keyingi','Next','Навбатӣ'],
loading:['Загрузка...','Yuklanmoqda...','Loading...','Боргузорӣ...'],error:['Ошибка','Xatolik','Error','Хатогӣ'],
yes:['Да','Ha','Yes','Ҳа'],no:['Нет','Yoʻq','No','Не'],
// Settings
ai_providers:['AI-провайдеры','AI-provayderlar','AI Providers','AI-провайдерҳо'],system:['Система','Tizim','System','Система'],
current_user:['Пользователь','Foydalanuvchi','User','Корбар'],
// Misc
media_after_save:['Фото загружаются после сохранения объекта.','Foto saqlashdan keyin yuklanadi.','Photos uploaded after saving.','Фото пас аз нигоҳдорӣ.'],
media_formats:['JPEG, PNG, WebP, MP4. До 20 файлов.','JPEG, PNG, WebP, MP4. 20 tagacha.','JPEG, PNG, WebP, MP4. Up to 20.','JPEG, PNG, WebP, MP4. То 20.'],
listing_created:['Объект создан. Загрузите фото.','Obyekt yaratildi. Foto yuklang.','Created. Upload photos.','Сохта шуд. Фото боргузорӣ кунед.'],
ai_assistant:['AI-ассистент','AI-yordamchi','AI Assistant','AI-ёрдамчӣ'],
describe_obj:['Опишите объект...','Obyektni tasvirlang...','Describe property...','Тавсиф кунед...'],
footer:['UBDOZ — портал недвижимости Узбекистана','UBDOZ — Oʻzbekiston koʻchmas mulk portali','UBDOZ — Uzbekistan Real Estate','UBDOZ — амволи ғайриманқули Ӯзбекистон'],
};

const LANGS=['ru','uz','en','tg'];
let currentLang=localStorage.getItem('ubdoz_lang')||'ru';

function t(key){const e=T[key];if(!e)return key;const i=LANGS.indexOf(currentLang);return e[i>=0?i:0]||e[0]||key}

function setLang(lang){
  currentLang=lang;localStorage.setItem('ubdoz_lang',lang);
  document.querySelectorAll('.lang-btn').forEach(b=>b.classList.toggle('active',b.dataset.lang===lang));
  applyTranslations();
  document.dispatchEvent(new CustomEvent('langchange',{detail:{lang}}));
}
function getLang(){return currentLang}
function renderLangSwitcher(){return LANGS.map(l=>`<button class="lang-btn ${currentLang===l?'active':''}" data-lang="${l}" onclick="setLang('${l}')">${l.toUpperCase()}</button>`).join('')}

// Apply translations to all DOM elements with data-t / data-t-placeholder
function applyTranslations(){
  document.querySelectorAll('[data-t]').forEach(el=>{
    const key=el.getAttribute('data-t');
    const val=t(key);
    if(el.tagName==='INPUT'||el.tagName==='TEXTAREA')el.placeholder=val;
    else el.textContent=val;
  });
  document.querySelectorAll('[data-t-placeholder]').forEach(el=>{
    el.placeholder=t(el.getAttribute('data-t-placeholder'));
  });
}
