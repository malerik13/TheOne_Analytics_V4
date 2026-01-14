🟣 TheOne Design System: Core UI Kit (v1.0)
Project: Analytics Dashboard (FinOps Extension)

Parent Brand: SWAPP (the-one.io)

Design Language: Cyber-Fintech / Deep Space High-Contrast

1. VISION & PHILOSOPHY
Мы строим интерфейс для людей, которые принимают решения на миллионы долларов.

Эстетика: Глубокая темнота, подчеркнутая неоновыми импульсами.

Принцип: «Data First, Design Second». Интерфейс не должен мешать цифрам; он должен подсвечивать аномалии и направлять взгляд.

Ощущение: Дорогой, технологичный, надежный инструмент уровня терминала Bloomberg, но из 2026 года.

2. COLOR PALETTE (The DNA)
Используем HEX-коды, извлеченные из Figma и рабочего приложения.

A. Backgrounds (The Layers)
Ink Black (--background): #08080C — Базовый слой. Абсолютная глубина.

Surface Dark (--card / --popover): #111118 — Слой карточек и модальных окон. Должен визуально «парить» над фоном.

Elevated Surface: #1F1F2E — Тонкие бордеры и состояние Hover.

B. Brand Colors (The Energy)
TheOne Violet (--primary): #9D50FF — Главный акцент. Цвет действия и бренда.

Electric Blue (--secondary / tide): #60A5FA — Вспомогательный. Используется для информационной навигации и вторичных данных.

C. Semantic Colors (The Status)
Success Neon (emerald): #10B981 — Только для прибыли (Net Profit > 0) и статуса FILLED.

Destructive Rose (rose): #F43F5E — Только для убытков (Net Profit < 0) и критических ошибок.

Anomaly Gold (amber): #FACC15 — Цвет внимания. Используется для аномалий, латентности и предупреждений.

3. TYPOGRAPHY (The Voice)
Primary Font: Inter (Google Fonts).

System Fallback: sans-serif.

Weights:

Regular (400) — Основной текст.

Medium (500) — Заголовки таблиц, кнопки.

SemiBold (600) — KPI показатели.

Bold (700) — Заголовки разделов.

Tracking (Letter Spacing): - Для заголовков KPI: tracking-[0.24em] (Caps).

Для таблиц: tracking-normal.

4. UI COMPONENTS SPECIFICATION
A. Tables (The Grid)
Header: Background #111118, текст muted-foreground, Caps, размер 10px-12px.

Row Hover: Смена фона на #1F1F2E.

Borders: Только горизонтальные, цвет #1F1F2E, толщина 1px.

B. Cards & Panels (The Containers)
Border-radius: var(--radius) = 0.75rem (12px).

Glassmorphism: Применение backdrop-filter: blur(18px) для модальных окон (Dialog).

Shadow: glow — мягкое свечение вокруг карточек вместо тяжелых теней.

C. KPI Widgets
Value: Крупный шрифт (24px+), белый цвет.

Label: Маленький, Caps, цвет #6B7280 (muted).

Interactive: Если KPI кликабелен, при наведении появляется легкое фиолетовое свечение (shadow-[#9D50FF]/20).

5. ICONOGRAPHY
Library: Lucide React.

Stroke Width: 2px.

Logic: - Рост/Прибыль: ArrowUpRight (Success).

Падение/Убыток: ArrowDownRight (Destructive).

Аномалия: AlertTriangle (Anomaly Gold).

6. CSS VARIABLES (For developers)
Вставь это в globals.css:

CSS

:root {
  --background: 240 10% 4%;    /* #08080C */
  --card: 240 10% 8%;          /* #111118 */
  --primary: 266 100% 66%;     /* #9D50FF */
  --secondary: 213 94% 68%;    /* #60A5FA */
  --success: 160 84% 39%;      /* #10B981 */
  --destructive: 351 90% 60%;  /* #F43F5E */
  --warning: 45 93% 47%;       /* #FACC15 */
  --border: 240 10% 15%;       /* #1F1F2E */
  --radius: 0.75rem;
}