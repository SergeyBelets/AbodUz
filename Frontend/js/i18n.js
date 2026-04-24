/* ============================================================
   UBDOZ i18n — UI translations
   Languages: ru, uz, en, tg
   Usage: t('key') returns translated string
   ============================================================ */

const TRANSLATIONS = {
  // ============================================================
  // COMMON
  // ============================================================
  'app.name': { ru:'UBDOZ', uz:'UBDOZ', en:'UBDOZ', tg:'UBDOZ' },
  'app.tagline': { ru:'Поиск недвижимости в Узбекистане', uz:'Oʻzbekistonda koʻchmas mulk qidirish', en:'Real Estate Search in Uzbekistan', tg:'Ҷустуҷӯи амволи ғайриманқул дар Ӯзбекистон' },
  'btn.save': { ru:'Сохранить', uz:'Saqlash', en:'Save', tg:'Нигоҳ доштан' },
  'btn.cancel': { ru:'Отмена', uz:'Bekor qilish', en:'Cancel', tg:'Бекор кардан' },
  'btn.delete': { ru:'Удалить', uz:'Oʻchirish', en:'Delete', tg:'Нест кардан' },
  'btn.edit': { ru:'Редактировать', uz:'Tahrirlash', en:'Edit', tg:'Таҳрир кардан' },
  'btn.back': { ru:'Назад', uz:'Orqaga', en:'Back', tg:'Бозгашт' },
  'btn.next': { ru:'Далее', uz:'Keyingi', en:'Next', tg:'Навбатӣ' },
  'btn.close': { ru:'Закрыть', uz:'Yopish', en:'Close', tg:'Пӯшидан' },
  'btn.search': { ru:'Найти', uz:'Qidirish', en:'Search', tg:'Ҷустуҷӯ' },
  'btn.upload': { ru:'Загрузить', uz:'Yuklash', en:'Upload', tg:'Боргузорӣ' },
  'btn.publish': { ru:'Опубликовать', uz:'Eʼlon qilish', en:'Publish', tg:'Нашр кардан' },
  'loading': { ru:'Загрузка...', uz:'Yuklanmoqda...', en:'Loading...', tg:'Боргузорӣ...' },
  'error': { ru:'Ошибка', uz:'Xatolik', en:'Error', tg:'Хатогӣ' },
  'not_found': { ru:'Не найдено', uz:'Topilmadi', en:'Not found', tg:'Ёфт нашуд' },
  'yes': { ru:'Да', uz:'Ha', en:'Yes', tg:'Ҳа' },
  'no': { ru:'Нет', uz:'Yoʻq', en:'No', tg:'Не' },

  // ============================================================
  // AUTH
  // ============================================================
  'auth.login': { ru:'Войти', uz:'Kirish', en:'Sign In', tg:'Даромадан' },
  'auth.login_title': { ru:'Вход в UBDOZ', uz:'UBDOZ ga kirish', en:'Sign In to UBDOZ', tg:'Ворид шудан ба UBDOZ' },
  'auth.register': { ru:'Зарегистрироваться', uz:'Roʻyxatdan oʻtish', en:'Sign Up', tg:'Бақайдгирӣ' },
  'auth.register_title': { ru:'Регистрация', uz:'Roʻyxatdan oʻtish', en:'Registration', tg:'Бақайдгирӣ' },
  'auth.email': { ru:'Email', uz:'Email', en:'Email', tg:'Email' },
  'auth.password': { ru:'Пароль', uz:'Parol', en:'Password', tg:'Рамз' },
  'auth.confirm_password': { ru:'Подтвердите пароль', uz:'Parolni tasdiqlang', en:'Confirm password', tg:'Тасдиқи рамз' },
  'auth.name': { ru:'Имя', uz:'Ism', en:'Name', tg:'Ном' },
  'auth.phone': { ru:'Телефон', uz:'Telefon', en:'Phone', tg:'Телефон' },
  'auth.role': { ru:'Роль', uz:'Rol', en:'Role', tg:'Нақш' },
  'auth.no_account': { ru:'Нет аккаунта?', uz:'Akkaunt yoʻqmi?', en:'No account?', tg:'Аккаунт надоред?' },
  'auth.has_account': { ru:'Уже есть аккаунт?', uz:'Akkauntingiz bormi?', en:'Already have an account?', tg:'Аккаунт доред?' },
  'auth.forgot_password': { ru:'Забыли пароль?', uz:'Parolni unutdingizmi?', en:'Forgot password?', tg:'Рамзро фаромӯш кардед?' },
  'auth.fill_all': { ru:'Заполните все поля', uz:'Barcha maydonlarni toʻldiring', en:'Fill in all fields', tg:'Ҳама майдонҳоро пур кунед' },
  'auth.wrong_credentials': { ru:'Неверный email или пароль', uz:'Email yoki parol notoʻgʻri', en:'Invalid email or password', tg:'Email ё рамзи нодуруст' },
  'auth.password_min': { ru:'Пароль минимум 8 символов', uz:'Parol kamida 8 belgi', en:'Password min 8 characters', tg:'Рамз ҳадди ақал 8 аломат' },
  'auth.password_mismatch': { ru:'Пароли не совпадают', uz:'Parollar mos emas', en:'Passwords do not match', tg:'Рамзҳо мувофиқ нестанд' },
  'auth.confirm_email': { ru:'Подтвердите email', uz:'Emailni tasdiqlang', en:'Confirm email', tg:'Emailро тасдиқ кунед' },
  'auth.code_sent': { ru:'Код отправлен на', uz:'Kod yuborildi', en:'Code sent to', tg:'Рамз фиристода шуд ба' },
  'auth.confirm_code': { ru:'Код подтверждения', uz:'Tasdiqlash kodi', en:'Confirmation code', tg:'Рамзи тасдиқ' },
  'auth.confirm': { ru:'Подтвердить', uz:'Tasdiqlash', en:'Confirm', tg:'Тасдиқ кардан' },
  'auth.hint': { ru:'Введите email и пароль вашего аккаунта UBDOZ', uz:'UBDOZ akkauntingiz email va parolini kiriting', en:'Enter your UBDOZ account email and password', tg:'Email ва рамзи аккаунти UBDOZ-и худро ворид кунед' },

  // Roles
  'role.buyer': { ru:'Покупатель', uz:'Xaridor', en:'Buyer', tg:'Харидор' },
  'role.agent': { ru:'Агент', uz:'Agent', en:'Agent', tg:'Агент' },
  'role.developer': { ru:'Застройщик', uz:'Quruvchi', en:'Developer', tg:'Созанда' },
  'role.admin': { ru:'Админ', uz:'Admin', en:'Admin', tg:'Админ' },
  'role.buyer_desc': { ru:'Покупатель — ищу недвижимость', uz:'Xaridor — koʻchmas mulk qidiraman', en:'Buyer — looking for property', tg:'Харидор — амволи ғайриманқул меҷӯям' },
  'role.agent_desc': { ru:'Агент — размещаю объекты', uz:'Agent — eʼlon joylashtiraman', en:'Agent — posting listings', tg:'Агент — эълонҳо ҷойгир мекунам' },
  'role.developer_desc': { ru:'Застройщик — продаю проекты', uz:'Quruvchi — loyihalarni sotaman', en:'Developer — selling projects', tg:'Созанда — лоиҳаҳо мефурӯшам' },

  // ============================================================
  // NAVIGATION / ADMIN SIDEBAR
  // ============================================================
  'nav.dashboard': { ru:'Дашборд', uz:'Boshqaruv paneli', en:'Dashboard', tg:'Панели идоракунӣ' },
  'nav.moderation': { ru:'Модерация', uz:'Moderatsiya', en:'Moderation', tg:'Модератсия' },
  'nav.users': { ru:'Пользователи', uz:'Foydalanuvchilar', en:'Users', tg:'Корбарон' },
  'nav.listings': { ru:'Объекты', uz:'Obyektlar', en:'Listings', tg:'Объектҳо' },
  'nav.add_listing': { ru:'Добавить объект', uz:'Obyekt qoʻshish', en:'Add Listing', tg:'Илова кардани объект' },
  'nav.settings': { ru:'Настройки', uz:'Sozlamalar', en:'Settings', tg:'Танзимот' },
  'nav.logout': { ru:'Выйти', uz:'Chiqish', en:'Logout', tg:'Баромадан' },

  // ============================================================
  // PROPERTY TYPES
  // ============================================================
  'type.apartment': { ru:'Квартира', uz:'Kvartira', en:'Apartment', tg:'Квартира' },
  'type.house': { ru:'Дом', uz:'Uy', en:'House', tg:'Хона' },
  'type.villa': { ru:'Вилла', uz:'Villa', en:'Villa', tg:'Вилла' },
  'type.commercial': { ru:'Коммерческая', uz:'Tijorat', en:'Commercial', tg:'Тиҷоратӣ' },
  'type.land': { ru:'Участок', uz:'Yer', en:'Land', tg:'Замин' },
  'type.newbuild': { ru:'Новостройка', uz:'Yangi qurilish', en:'New Build', tg:'Бинои нав' },

  // ============================================================
  // LISTING TYPES
  // ============================================================
  'deal.sale': { ru:'Продажа', uz:'Sotish', en:'Sale', tg:'Фурӯш' },
  'deal.rent': { ru:'Аренда', uz:'Ijara', en:'Rent', tg:'Иҷора' },

  // ============================================================
  // LISTING STATUSES
  // ============================================================
  'status.draft': { ru:'Черновик', uz:'Qoralama', en:'Draft', tg:'Лоиҳа' },
  'status.moderation': { ru:'На модерации', uz:'Moderatsiyada', en:'In Review', tg:'Дар модератсия' },
  'status.active': { ru:'Активно', uz:'Faol', en:'Active', tg:'Фаъол' },
  'status.sold': { ru:'Продано', uz:'Sotilgan', en:'Sold', tg:'Фурӯхташуда' },
  'status.archived': { ru:'Архив', uz:'Arxiv', en:'Archived', tg:'Архив' },
  'status.rejected': { ru:'Отклонено', uz:'Rad etilgan', en:'Rejected', tg:'Радшуда' },

  // ============================================================
  // SEARCH / FILTERS
  // ============================================================
  'search.placeholder': { ru:'Квартира в Ташкенте до $80,000...', uz:'Toshkentda kvartira $80,000 gacha...', en:'Apartment in Tashkent under $80,000...', tg:'Квартира дар Тошканд то $80,000...' },
  'search.type': { ru:'Тип объекта', uz:'Obyekt turi', en:'Property type', tg:'Навъи объект' },
  'search.deal_type': { ru:'Тип сделки', uz:'Bitim turi', en:'Deal type', tg:'Навъи муомила' },
  'search.price_from': { ru:'Цена от $', uz:'Narx $ dan', en:'Price from $', tg:'Нарх аз $' },
  'search.price_to': { ru:'до $', uz:'gacha $', en:'to $', tg:'то $' },
  'search.rooms_from': { ru:'Комнат от', uz:'Xona dan', en:'Rooms from', tg:'Хонаҳо аз' },
  'search.sort_new': { ru:'Новые', uz:'Yangi', en:'Newest', tg:'Нав' },
  'search.sort_cheap': { ru:'Дешевле', uz:'Arzon', en:'Cheapest', tg:'Арзон' },
  'search.sort_expensive': { ru:'Дороже', uz:'Qimmat', en:'Most expensive', tg:'Қимат' },
  'search.sort_area': { ru:'Больше площадь', uz:'Katta maydon', en:'Largest area', tg:'Масоҳати калон' },
  'search.results': { ru:'Объявления', uz:'Eʼlonlar', en:'Listings', tg:'Эълонҳо' },
  'search.found': { ru:'найдено', uz:'topildi', en:'found', tg:'ёфт шуд' },
  'search.nothing': { ru:'Ничего не найдено. Попробуйте изменить фильтры.', uz:'Hech narsa topilmadi. Filtrlarni oʻzgartirib koʻring.', en:'Nothing found. Try changing filters.', tg:'Чизе ёфт нашуд. Филтрҳоро тағйир диҳед.' },
  'search.ai_analyzing': { ru:'🤖 Анализирую запрос...', uz:'🤖 Soʻrov tahlil qilinmoqda...', en:'🤖 Analyzing query...', tg:'🤖 Таҳлили дархост...' },

  // ============================================================
  // LISTING DETAIL
  // ============================================================
  'detail.characteristics': { ru:'Характеристики', uz:'Xususiyatlar', en:'Characteristics', tg:'Хусусиятҳо' },
  'detail.description': { ru:'Описание', uz:'Tavsif', en:'Description', tg:'Тавсиф' },
  'detail.floor_plan': { ru:'Планировка', uz:'Rejalashtirish', en:'Floor Plan', tg:'Нақшаи ошёна' },
  'detail.on_map': { ru:'На карте', uz:'Xaritada', en:'On Map', tg:'Дар харита' },
  'detail.nearby': { ru:'Рядом', uz:'Yaqinida', en:'Nearby', tg:'Дар наздикӣ' },
  'detail.tags': { ru:'Теги', uz:'Teglar', en:'Tags', tg:'Тегҳо' },
  'detail.price_request': { ru:'Цена по запросу', uz:'Narx soʻrov boʻyicha', en:'Price on request', tg:'Нарх аз рӯи дархост' },
  'detail.negotiable': { ru:'торг', uz:'savdo', en:'negotiable', tg:'савдо' },
  'detail.rooms': { ru:'комн.', uz:'xona', en:'rooms', tg:'хона' },
  'detail.floor': { ru:'эт.', uz:'qavat', en:'fl.', tg:'ошёна' },

  // Property attributes
  'attr.type': { ru:'Тип', uz:'Turi', en:'Type', tg:'Навъ' },
  'attr.deal': { ru:'Сделка', uz:'Bitim', en:'Deal', tg:'Муомила' },
  'attr.rooms': { ru:'Комнаты', uz:'Xonalar', en:'Rooms', tg:'Хонаҳо' },
  'attr.bathrooms': { ru:'Ванные', uz:'Hammom', en:'Bathrooms', tg:'Ҳаммом' },
  'attr.area_total': { ru:'Площадь общ.', uz:'Umumiy maydon', en:'Total area', tg:'Масоҳати умумӣ' },
  'attr.area_living': { ru:'Площадь жил.', uz:'Yashash maydoni', en:'Living area', tg:'Масоҳати зистӣ' },
  'attr.area_kitchen': { ru:'Кухня', uz:'Oshxona', en:'Kitchen', tg:'Ошхона' },
  'attr.floor': { ru:'Этаж', uz:'Qavat', en:'Floor', tg:'Ошёна' },
  'attr.building_type': { ru:'Тип дома', uz:'Uy turi', en:'Building type', tg:'Навъи бино' },
  'attr.condition': { ru:'Состояние', uz:'Holati', en:'Condition', tg:'Ҳолат' },
  'attr.finish': { ru:'Отделка', uz:'Pardozlash', en:'Finish', tg:'Пардоз' },
  'attr.heating': { ru:'Отопление', uz:'Isitish', en:'Heating', tg:'Гармкунӣ' },
  'attr.year_built': { ru:'Год постройки', uz:'Qurilgan yili', en:'Year built', tg:'Соли сохтмон' },
  'attr.ceiling': { ru:'Потолки', uz:'Shiftlar', en:'Ceilings', tg:'Шифтҳо' },
  'attr.elevator': { ru:'Лифт', uz:'Lift', en:'Elevator', tg:'Лифт' },
  'attr.parking': { ru:'Парковка', uz:'Avtoturargoh', en:'Parking', tg:'Паркинг' },
  'attr.furniture': { ru:'Мебель', uz:'Mebel', en:'Furniture', tg:'Мебел' },

  // Building types
  'building.monolith': { ru:'Монолит', uz:'Monolit', en:'Monolith', tg:'Монолит' },
  'building.panel': { ru:'Панель', uz:'Panel', en:'Panel', tg:'Панел' },
  'building.brick': { ru:'Кирпич', uz:'Gʻisht', en:'Brick', tg:'Хишт' },
  'building.frame': { ru:'Каркас', uz:'Karkasli', en:'Frame', tg:'Каркас' },

  // Condition types
  'condition.new': { ru:'Новое', uz:'Yangi', en:'New', tg:'Нав' },
  'condition.renovated': { ru:'С ремонтом', uz:'Taʼmirlangan', en:'Renovated', tg:'Таъмиршуда' },
  'condition.good': { ru:'Хорошее', uz:'Yaxshi', en:'Good', tg:'Хуб' },
  'condition.needs_repair': { ru:'Треб. ремонт', uz:'Taʼmir talab', en:'Needs repair', tg:'Таъмир лозим' },
  'condition.shell': { ru:'Черновая', uz:'Qora pardoz', en:'Shell', tg:'Бепардоз' },

  // Heating
  'heating.central': { ru:'Центральное', uz:'Markaziy', en:'Central', tg:'Марказӣ' },
  'heating.autonomous': { ru:'Автономное', uz:'Avtonom', en:'Autonomous', tg:'Мустақил' },
  'heating.electric': { ru:'Электрическое', uz:'Elektr', en:'Electric', tg:'Барқӣ' },
  'heating.none': { ru:'Нет', uz:'Yoʻq', en:'None', tg:'Нест' },

  // ============================================================
  // DASHBOARD
  // ============================================================
  'dash.on_moderation': { ru:'На модерации', uz:'Moderatsiyada', en:'In Review', tg:'Дар модератсия' },
  'dash.active_listings': { ru:'Активных', uz:'Faol', en:'Active', tg:'Фаъол' },
  'dash.total_users': { ru:'Пользователей', uz:'Foydalanuvchilar', en:'Users', tg:'Корбарон' },
  'dash.total_listings': { ru:'Всего объектов', uz:'Jami obyektlar', en:'Total listings', tg:'Ҳамаи объектҳо' },
  'dash.by_roles': { ru:'По ролям', uz:'Rollar boʻyicha', en:'By roles', tg:'Аз рӯи нақшҳо' },
  'dash.by_status': { ru:'По статусам', uz:'Statuslar boʻyicha', en:'By statuses', tg:'Аз рӯи вазъиятҳо' },
  'dash.recent': { ru:'Последние', uz:'Soʻnggi', en:'Recent', tg:'Охирин' },
  'dash.no_listings': { ru:'Нет объектов', uz:'Obyektlar yoʻq', en:'No listings', tg:'Объектҳо нест' },

  // ============================================================
  // MODERATION
  // ============================================================
  'mod.approve': { ru:'Одобрить', uz:'Tasdiqlash', en:'Approve', tg:'Тасдиқ кардан' },
  'mod.reject': { ru:'Отклонить', uz:'Rad etish', en:'Reject', tg:'Рад кардан' },
  'mod.reason': { ru:'Причина:', uz:'Sabab:', en:'Reason:', tg:'Сабаб:' },
  'mod.all_clear': { ru:'Всё проверено!', uz:'Hammasi tekshirildi!', en:'All reviewed!', tg:'Ҳама тафтиш шуд!' },
  'mod.awaiting': { ru:'ожидают проверки', uz:'tekshiruvda', en:'awaiting review', tg:'дар интизори тафтиш' },
  'mod.similar': { ru:'Похожие объекты', uz:'Oʻxshash obyektlar', en:'Similar listings', tg:'Объектҳои монанд' },

  // ============================================================
  // WIZARD
  // ============================================================
  'wiz.add_listing': { ru:'Добавить объект', uz:'Obyekt qoʻshish', en:'Add Listing', tg:'Илова кардани объект' },
  'wiz.step': { ru:'Шаг', uz:'Qadam', en:'Step', tg:'Қадам' },
  'wiz.type': { ru:'Тип объекта', uz:'Obyekt turi', en:'Property Type', tg:'Навъи объект' },
  'wiz.address': { ru:'Адрес', uz:'Manzil', en:'Address', tg:'Суроға' },
  'wiz.specs': { ru:'Характеристики', uz:'Xususiyatlar', en:'Specifications', tg:'Хусусиятҳо' },
  'wiz.amenities': { ru:'Удобства', uz:'Qulayliklar', en:'Amenities', tg:'Имконот' },
  'wiz.media': { ru:'Медиа', uz:'Media', en:'Media', tg:'Медиа' },
  'wiz.price': { ru:'Цена', uz:'Narx', en:'Price', tg:'Нарх' },
  'wiz.deal_type': { ru:'Тип сделки', uz:'Bitim turi', en:'Deal Type', tg:'Навъи муомила' },
  'wiz.city': { ru:'Город', uz:'Shahar', en:'City', tg:'Шаҳр' },
  'wiz.district': { ru:'Район', uz:'Tuman', en:'District', tg:'Ноҳия' },
  'wiz.street': { ru:'Улица', uz:'Koʻcha', en:'Street', tg:'Кӯча' },
  'wiz.building': { ru:'Дом', uz:'Uy', en:'Building', tg:'Бино' },
  'wiz.block': { ru:'Квартал', uz:'Mavze', en:'Block', tg:'Маҳалла' },
  'wiz.complex': { ru:'ЖК', uz:'TK', en:'Complex', tg:'МК' },
  'wiz.apartment': { ru:'Квартира', uz:'Kvartira', en:'Apartment', tg:'Квартира' },
  'wiz.area': { ru:'Площадь, м²', uz:'Maydon, m²', en:'Area, m²', tg:'Масоҳат, м²' },
  'wiz.living': { ru:'Жилая', uz:'Yashash', en:'Living', tg:'Зистӣ' },
  'wiz.kitchen': { ru:'Кухня', uz:'Oshxona', en:'Kitchen', tg:'Ошхона' },
  'wiz.rooms_count': { ru:'Комнат', uz:'Xonalar', en:'Rooms', tg:'Хонаҳо' },
  'wiz.bedrooms': { ru:'Спален', uz:'Yotoqxonalar', en:'Bedrooms', tg:'Хобгоҳҳо' },
  'wiz.bathrooms': { ru:'Санузлов', uz:'Hammomlar', en:'Bathrooms', tg:'Ҳаммомҳо' },
  'wiz.floor': { ru:'Этаж', uz:'Qavat', en:'Floor', tg:'Ошёна' },
  'wiz.floors_total': { ru:'Этажей', uz:'Qavatlar', en:'Floors', tg:'Ошёнаҳо' },
  'wiz.year': { ru:'Год', uz:'Yil', en:'Year', tg:'Сол' },
  'wiz.ceiling': { ru:'Потолки', uz:'Shiftlar', en:'Ceilings', tg:'Шифтҳо' },
  'wiz.price_field': { ru:'Цена', uz:'Narx', en:'Price', tg:'Нарх' },
  'wiz.currency': { ru:'Валюта', uz:'Valyuta', en:'Currency', tg:'Асъор' },
  'wiz.negotiable': { ru:'Торг', uz:'Savdo', en:'Negotiable', tg:'Савдо' },
  'wiz.contacts': { ru:'Контакты', uz:'Kontaktlar', en:'Contacts', tg:'Тамос' },
  'wiz.preview': { ru:'Превью', uz:'Koʻrish', en:'Preview', tg:'Пешнамоиш' },
  'wiz.fill_price_phone': { ru:'Укажите цену и телефон', uz:'Narx va telefonni kiriting', en:'Enter price and phone', tg:'Нарх ва телефонро ворид кунед' },
  'wiz.published': { ru:'Объект отправлен на модерацию!', uz:'Obyekt moderatsiyaga yuborildi!', en:'Listing submitted for review!', tg:'Объект ба модератсия фиристода шуд!' },
  'wiz.published_desc': { ru:'Вы получите уведомление на email о результате проверки.', uz:'Tekshiruv natijasi haqida email orqali xabar olasiz.', en:'You will receive an email notification about the review result.', tg:'Шумо дар бораи натиҷаи тафтиш тавассути email хабар мегиред.' },

  // Amenities
  'amenity.pool': { ru:'Бассейн', uz:'Basseyn', en:'Pool', tg:'Ҳавз' },
  'amenity.gym': { ru:'Спортзал', uz:'Sport zal', en:'Gym', tg:'Толори варзиш' },
  'amenity.playground': { ru:'Дет. площадка', uz:'Bolalar maydoni', en:'Playground', tg:'Майдонча' },
  'amenity.parking': { ru:'Парковка', uz:'Avtoturargoh', en:'Parking', tg:'Паркинг' },
  'amenity.concierge': { ru:'Консьерж', uz:'Konsyerj', en:'Concierge', tg:'Консерж' },
  'amenity.security': { ru:'Охрана', uz:'Qoʻriqlash', en:'Security', tg:'Муҳофизат' },
  'amenity.elevator': { ru:'Лифт', uz:'Lift', en:'Elevator', tg:'Лифт' },
  'amenity.garden': { ru:'Двор/сад', uz:'Hovli/bogʻ', en:'Garden', tg:'Ҳавлӣ/боғ' },
  'amenity.balcony': { ru:'Балкон', uz:'Balkon', en:'Balcony', tg:'Балкон' },
  'amenity.ac': { ru:'Кондиционер', uz:'Konditsioner', en:'AC', tg:'Кондитсионер' },
  'amenity.internet': { ru:'Интернет', uz:'Internet', en:'Internet', tg:'Интернет' },
  'amenity.gas': { ru:'Газ', uz:'Gaz', en:'Gas', tg:'Газ' },

  // ============================================================
  // USERS TABLE
  // ============================================================
  'users.title': { ru:'Пользователи', uz:'Foydalanuvchilar', en:'Users', tg:'Корбарон' },
  'users.search': { ru:'Поиск...', uz:'Qidirish...', en:'Search...', tg:'Ҷустуҷӯ...' },
  'users.all': { ru:'Все', uz:'Hammasi', en:'All', tg:'Ҳама' },
  'users.user': { ru:'Пользователь', uz:'Foydalanuvchi', en:'User', tg:'Корбар' },
  'users.status': { ru:'Статус', uz:'Status', en:'Status', tg:'Вазъият' },
  'users.date': { ru:'Дата', uz:'Sana', en:'Date', tg:'Сана' },
  'users.verified': { ru:'Верифицирован', uz:'Tasdiqlangan', en:'Verified', tg:'Тасдиқшуда' },
  'users.not_verified': { ru:'Не верифицирован', uz:'Tasdiqlanmagan', en:'Not verified', tg:'Тасдиқ нашуда' },
  'users.blocked': { ru:'Заблокирован', uz:'Bloklangan', en:'Blocked', tg:'Блокшуда' },
  'users.admin_only': { ru:'Доступ только для админов', uz:'Faqat adminlar uchun', en:'Admin access only', tg:'Танҳо барои админҳо' },

  // ============================================================
  // MEDIA
  // ============================================================
  'media.photos': { ru:'Фото и видео', uz:'Foto va video', en:'Photos & Videos', tg:'Фото ва видео' },
  'media.floor_plan': { ru:'Планировка', uz:'Rejalashtirish', en:'Floor Plan', tg:'Нақшаи ошёна' },
  'media.primary': { ru:'Главное', uz:'Asosiy', en:'Primary', tg:'Асосӣ' },
  'media.paste_hint': { ru:'Ctrl+V — вставить из буфера', uz:'Ctrl+V — buferdan joylashtirish', en:'Ctrl+V — paste from clipboard', tg:'Ctrl+V — аз буфер гузоштан' },
  'media.not_uploaded': { ru:'Не загружена', uz:'Yuklanmagan', en:'Not uploaded', tg:'Боргузорӣ нашудааст' },
  'media.replace': { ru:'Заменить', uz:'Almashtirish', en:'Replace', tg:'Иваз кардан' },
  'media.set_primary': { ru:'Сделать главным', uz:'Asosiy qilish', en:'Set as primary', tg:'Асосӣ кардан' },
  'media.delete_confirm': { ru:'Удалить фото?', uz:'Fotoni oʻchirish?', en:'Delete photo?', tg:'Фотосуратро нест кардан?' },

  // ============================================================
  // FOOTER
  // ============================================================
  'footer.text': { ru:'UBDOZ Dev — тестовый портал недвижимости Узбекистана', uz:'UBDOZ Dev — Oʻzbekiston koʻchmas mulk test portali', en:'UBDOZ Dev — test real estate portal of Uzbekistan', tg:'UBDOZ Dev — портали санҷишии амволи ғайриманқули Ӯзбекистон' },
};

// ============================================================
// LANGUAGE ENGINE
// ============================================================
let currentLang = localStorage.getItem('ubdoz_lang') || 'ru';

function t(key, fallback) {
  const entry = TRANSLATIONS[key];
  if (!entry) return fallback || key;
  return entry[currentLang] || entry['ru'] || fallback || key;
}

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('ubdoz_lang', lang);
  // Update lang switcher UI
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
  // Dispatch event for pages to re-render
  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
}

function getLang() { return currentLang; }

// Language switcher HTML (insert into header)
function renderLangSwitcher() {
  return ['ru','uz','en','tg'].map(l =>
    `<button class="lang-btn ${currentLang===l?'active':''}" data-lang="${l}" onclick="setLang('${l}')">${l.toUpperCase()}</button>`
  ).join('');
}
