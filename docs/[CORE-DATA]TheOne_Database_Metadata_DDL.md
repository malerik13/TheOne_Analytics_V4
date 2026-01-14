Это DDL и структура таблиц базы данных проекта TheOne. Используй это как основной справочник при ответах на технические вопросы о данных

| table\_name | column\_name | data\_type | is\_nullable | column\_default | column\_comment |
| :--- | :--- | :--- | :--- | :--- | :--- |
| address\_encodings | id | integer | NO | nextval\('address\_encodings\_id\_seq'::regclass\) | null |
| address\_encodings | name | character varying | YES | null | null |
| balance\_locks | id | bigint | NO | nextval\('balance\_locks\_id\_seq'::regclass\) | null |
| balance\_locks | balance\_id | bigint | NO | null | null |
| balance\_locks | balance\_type\_id | integer | NO | null | null |
| balance\_locks | reserved\_amount | numeric | YES | null | null |
| balance\_locks | is\_deposit | boolean | YES | null | null |
| balance\_locks | is\_active | boolean | YES | null | null |
| balance\_locks | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| balance\_locks | updated\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| balance\_locks | expired\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| balance\_motions | id | bigint | NO | nextval\('balance\_motions\_id\_seq'::regclass\) | null |
| balance\_motions | motion\_type\_id | bigint | NO | null | null |
| balance\_motions | balance\_id | bigint | NO | null | null |
| balance\_motions | balance\_before | numeric | YES | null | null |
| balance\_motions | balance\_after | numeric | YES | null | null |
| balance\_motions | balance\_delta | numeric | YES | null | null |
| balance\_motions | reserved\_balance\_before | numeric | YES | null | null |
| balance\_motions | reserved\_balance\_after | numeric | YES | null | null |
| balance\_motions | reserved\_balance\_delta | numeric | YES | null | null |
| balance\_motions | timestamp | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| balance\_types | id | bigint | NO | nextval\('balance\_types\_id\_seq'::regclass\) | null |
| balance\_types | balance\_type | character varying | YES | null | null |
| balances | id | bigint | NO | nextval\('balances\_id\_seq'::regclass\) | null |
| balances | balance | numeric | NO | null | null |
| balances | reserved\_balance | numeric | NO | null | null |
| balances | last\_update | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| balances | last\_balance\_motion\_type\_id | bigint | YES | null | null |
| balances | user\_id | bigint | NO | null | null |
| balances | wallet\_type | integer | YES | null | null |
| balances | currency\_id | bigint | NO | null | null |
| balances | pair\_id | bigint | YES | null | null |
| balances | network\_currency\_id | bigint | NO | 0 | null |
| balances\_snapshots | id | bigint | NO | nextval\('balances\_snapshots\_id\_seq'::regclass\) | null |
| balances\_snapshots | balance\_id | bigint | NO | null | null |
| balances\_snapshots | balance | numeric | NO | null | null |
| balances\_snapshots | balance\_usd | numeric | NO | null | null |
| balances\_snapshots | timestamp | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| cex\_provider\_configs | id | bigint | NO | nextval\('cex\_provider\_configs\_id\_seq'::regclass\) | null |
| cex\_provider\_configs | instance\_id | integer | YES | null | null |
| cex\_provider\_configs | pair\_id | bigint | YES | null | null |
| cex\_provider\_configs | enabled | boolean | NO | false | null |
| cex\_provider\_configs | network\_id | integer | YES | null | null |
| cex\_provider\_configs | pair\_slug | character varying | YES | null | null |
| cex\_provider\_configs | liquidity\_ttl\_seconds | bigint | NO | 300 | null |
| cex\_provider\_configs | force\_disable | boolean | NO | false | null |
| cex\_withdraw\_settings | id | bigint | NO | nextval\('cex\_withdraw\_settings\_id\_seq'::regclass\) | null |
| cex\_withdraw\_settings | source\_network\_id | bigint | NO | null | null |
| cex\_withdraw\_settings | dest\_network\_id | bigint | NO | null | null |
| cex\_withdraw\_settings | currency\_id | bigint | NO | null | null |
| cex\_withdraw\_settings | enabled | boolean | NO | false | null |
| cex\_withdraw\_settings | min\_withdraw\_amount | numeric | NO | null | null |
| cex\_withdraw\_settings | withdraw\_fee\_amount | numeric | NO | '0'::numeric | null |
| cex\_withdraw\_settings | withdraw\_fee\_percent | numeric | NO | '0'::numeric | null |
| cex\_withdraw\_settings | withdraw\_wallet | character varying | YES | '0'::character varying | null |
| cex\_withdraw\_settings | max\_withdraw\_amount | numeric | YES | '0'::numeric | null |
| cex\_withdraw\_settings | min\_accuracy | integer | NO | 8 | null |
| cex\_withdraw\_settings | manual\_disabled | boolean | NO | false | null |
| claim\_history | id | integer | NO | nextval\('claim\_history\_id\_seq'::regclass\) | null |
| claim\_history | external\_id | character varying | YES | gen\_random\_uuid\(\) | null |
| claim\_history | user\_id | bigint | YES | null | null |
| claim\_history | currency\_id | bigint | YES | null | null |
| claim\_history | amount | numeric | YES | null | null |
| claim\_history | value\_usd | numeric | YES | null | null |
| claim\_history | fee\_amount | numeric | YES | null | null |
| claim\_history | claimed\_at | timestamp with time zone | YES | null | null |
| claim\_history | network\_currency\_id | bigint | NO | 0 | null |
| claim\_settings | id | integer | NO | nextval\('claim\_settings\_id\_seq'::regclass\) | null |
| claim\_settings | user\_rank | integer | YES | null | null |
| claim\_settings | user\_id | bigint | YES | null | null |
| claim\_settings | free\_claims\_count | integer | YES | null | null |
| claim\_settings | claim\_fee\_percent | numeric | YES | null | null |
| claim\_settings | minimal\_claim\_value\_usd | numeric | YES | null | null |
| currencies | id | bigint | NO | nextval\('currencies\_id\_seq'::regclass\) | null |
| currencies | name | character varying | YES | null | null |
| currencies | symbol | character varying | YES | null | null |
| currencies | slug | character varying | YES | null | null |
| currencies | precision | integer | YES | null | null |
| currencies | min\_order\_size | numeric | YES | null | null |
| currencies | max\_order\_size | numeric | YES | null | null |
| currencies | popular | boolean | YES | false | null |
| currencies | is\_test | boolean | YES | false | null |
| currencies | is\_whitelisted | boolean | YES | false | null |
| currencies | enabled | boolean | YES | false | null |
| currencies | trusted | boolean | YES | false | null |
| currencies | cmc\_rank | integer | NO | 10000 | null |
| currencies | multiplier | bigint | NO | 1 | null |
| currencies | fee\_priority | integer | NO | 0 | null |
| currencies\_settings | id | bigint | NO | nextval\('currencies\_settings\_id\_seq'::regclass\) | null |
| currencies\_settings | currency\_id | bigint | NO | null | null |
| currencies\_settings | network\_id | bigint | NO | null | null |
| currencies\_settings | deposit\_supported | boolean | NO | false | null |
| currencies\_settings | withdraw\_supported | boolean | NO | false | null |
| currencies\_settings | active | boolean | NO | false | null |
| currencies\_settings | minimal\_deposit | numeric | NO | '0'::numeric | null |
| currencies\_settings | minimal\_withdraw | numeric | NO | '0'::numeric | null |
| currencies\_settings | withdraw\_fee\_amount | numeric | NO | '0'::numeric | null |
| currencies\_settings | maximum\_withdraw | numeric | NO | '0'::numeric | null |
| currencies\_settings | manual\_execution | boolean | NO | false | null |
| custody\_balances | id | bigint | NO | nextval\('custody\_balances\_id\_seq'::regclass\) | null |
| custody\_balances | balance | numeric | NO | null | null |
| custody\_balances | reserved\_balance | numeric | NO | null | null |
| custody\_balances | last\_update | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| custody\_balances | last\_balance\_motion\_type\_id | bigint | YES | null | null |
| custody\_balances | user\_id | bigint | NO | null | null |
| custody\_balances | custody\_id | bigint | NO | null | null |
| custody\_balances | network\_id | bigint | NO | null | null |
| custody\_balances | network\_currency\_id | bigint | NO | null | null |
| deposits\_withdrawals | id | text | NO | null | null |
| deposits\_withdrawals | user\_id | bigint | NO | null | null |
| deposits\_withdrawals | balance\_id | bigint | YES | null | null |
| deposits\_withdrawals | network\_id | bigint | NO | null | null |
| deposits\_withdrawals | lock\_id | bigint | YES | null | null |
| deposits\_withdrawals | custody\_lock\_id | bigint | YES | null | null |
| deposits\_withdrawals | network\_lock\_id | bigint | YES | null | null |
| deposits\_withdrawals | currency\_id | bigint | NO | null | null |
| deposits\_withdrawals | tx\_hash | character varying | YES | null | null |
| deposits\_withdrawals | address | character varying | YES | null | null |
| deposits\_withdrawals | amount | numeric | YES | null | null |
| deposits\_withdrawals | fee\_amount | numeric | YES | null | null |
| deposits\_withdrawals | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| deposits\_withdrawals | updated\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| deposits\_withdrawals | status | smallint | YES | null | null |
| deposits\_withdrawals | is\_deposit | boolean | YES | null | null |
| deposits\_withdrawals | value\_usd | numeric | YES | null | null |
| deposits\_withdrawals | source\_network\_id | bigint | YES | null | null |
| deposits\_withdrawals | custody\_balance\_id | bigint | YES | null | null |
| deposits\_withdrawals | external\_id | character varying | YES | null | null |
| deposits\_withdrawals | request\_id | character varying | YES | null | null |
| deposits\_withdrawals | internal\_id | bigint | YES | nextval\('deposits\_withdrawals\_internal\_id\_seq'::regclass\) | null |
| deposits\_withdrawals | network\_fee | numeric | YES | '0'::numeric | null |
| deposits\_withdrawals | internal | boolean | NO | false | null |
| deposits\_withdrawals | expire\_at | timestamp with time zone | YES | null | null |
| dex\_coins | id | bigint | NO | nextval\('dex\_coins\_id\_seq'::regclass\) | null |
| dex\_coins | currency\_id | bigint | YES | null | null |
| dex\_coins | network\_currency\_id | bigint | YES | null | null |
| dex\_coins | symbol | character varying | YES | null | null |
| dex\_coins | contract | character varying | YES | null | null |
| dex\_coins | network | character varying | YES | null | null |
| dex\_coins | precision | integer | YES | null | null |
| dex\_coins | cmc\_id | character varying | YES | null | null |
| dex\_coins | crk\_id | character varying | YES | null | null |
| dex\_coins | cgk\_id | character varying | YES | null | null |
| dex\_coins | price\_usd | bigint | YES | null | null |
| dex\_coins | rank | bigint | YES | null | null |
| dex\_coins | verified | boolean | YES | null | null |
| dex\_coins | whitelisted | boolean | YES | null | null |
| dex\_coins | updated\_at | timestamp without time zone | YES | null | null |
| dex\_pairs | id | bigint | NO | nextval\('dex\_pairs\_id\_seq'::regclass\) | null |
| dex\_pairs | contract | character varying | YES | null | null |
| dex\_pairs | network | character varying | YES | null | null |
| dex\_pairs | protocol | text | YES | null | null |
| dex\_pairs | factory | text | YES | null | null |
| dex\_pairs | version | bigint | YES | null | null |
| dex\_pairs | fee | bigint | YES | null | null |
| dex\_pairs | base\_coin\_id | bigint | YES | null | null |
| dex\_pairs | quote\_coin\_id | bigint | YES | null | null |
| dex\_pairs | broker\_pair\_id | bigint | YES | null | null |
| dex\_pairs | network\_pair\_id | bigint | YES | null | null |
| dex\_pairs | liquidity | bigint | YES | null | null |
| dex\_pairs | daily\_volume | bigint | YES | null | null |
| dex\_pairs | price\_sell | bigint | YES | null | null |
| dex\_pairs | price\_buy | bigint | YES | null | null |
| dex\_pairs | whitelisted | boolean | YES | null | null |
| dex\_pairs | verified | boolean | YES | null | null |
| dex\_pairs | updated\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| dex\_pairs | address | character varying | YES | null | null |
| dex\_pairs | liquidity\_usd | numeric | YES | null | null |
| dex\_pairs | daily\_volume\_usd | numeric | YES | null | null |
| dex\_pairs | token\_a | character varying | YES | null | null |
| dex\_pairs | token\_b | character varying | YES | null | null |
| dex\_pairs | token\_a\_symbol | character varying | YES | null | null |
| dex\_pairs | token\_b\_symbol | character varying | YES | null | null |
| dex\_pairs | token\_a\_name | character varying | YES | null | null |
| dex\_pairs | token\_b\_name | character varying | YES | null | null |
| dex\_pairs | token\_a\_decimals | integer | YES | null | null |
| dex\_pairs | token\_b\_decimals | integer | YES | null | null |
| double\_points\_users | user\_id | bigint | NO | null | null |
| double\_points\_users | timestamp | timestamp without time zone | NO | null | null |
| external\_wallets | id | bigint | NO | nextval\('external\_wallets\_id\_seq'::regclass\) | null |
| external\_wallets | user\_id | bigint | YES | null | null |
| external\_wallets | wallet | text | YES | null | null |
| external\_wallets | key\_id | bigint | YES | null | null |
| external\_wallets | active | boolean | YES | null | null |
| external\_wallets | created\_at | timestamp with time zone | YES | null | null |
| external\_wallets | updated\_at | timestamp with time zone | YES | null | null |
| external\_wallets | address\_encoding\_id | integer | YES | 0 | null |
| failed\_start\_balance | wallet | text | YES | null | null |
| failed\_start\_balance | network | text | YES | null | null |
| fee | id | bigint | NO | nextval\('fee\_id\_seq'::regclass\) | null |
| fee | operation\_id | bigint | YES | null | null |
| fee | operation\_type | integer | YES | null | null |
| fee | date | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| fee | currency\_id | bigint | NO | null | null |
| fee | fee\_amount | numeric | YES | '0'::numeric | null |
| fee | referral\_fee\_amount | numeric | YES | '0'::numeric | null |
| fee | user\_id | bigint | NO | null | null |
| fee | network\_currency\_id | bigint | NO | 0 | null |
| group\_swap\_request | id | integer | NO | nextval\('group\_swap\_request\_id\_seq'::regclass\) | null |
| group\_swap\_request | user\_id | bigint | YES | null | null |
| group\_swap\_request | token\_a | character varying | YES | null | null |
| group\_swap\_request | token\_b | character varying | YES | null | null |
| group\_swap\_request | amount\_a | character varying | YES | null | null |
| group\_swap\_request | user\_rank | integer | YES | null | null |
| group\_swap\_request | amount\_b | character varying | YES | null | null |
| group\_swap\_request | compare | character varying | YES | null | null |
| group\_swap\_request | order\_id | bigint | YES | null | null |
| group\_swap\_request | group\_id | bigint | YES | null | null |
| group\_swap\_request | route | character varying | YES | null | null |
| group\_swap\_request | status | smallint | YES | null | null |
| group\_swap\_request | filter | character varying | YES | null | null |
| group\_swap\_request | token\_a\_slug | character varying | YES | null | null |
| group\_swap\_request | token\_b\_slug | character varying | YES | null | null |
| group\_swap\_request | token\_a\_id | bigint | YES | null | null |
| group\_swap\_request | token\_b\_id | bigint | YES | null | null |
| group\_swap\_request | sources | character varying | YES | null | null |
| keys | id | bigint | NO | nextval\('keys\_id\_seq'::regclass\) | null |
| keys | key | text | YES | null | null |
| keys | created\_at | timestamp with time zone | YES | null | null |
| keys | updated\_at | timestamp with time zone | YES | null | null |
| leaderboard\_metrics | id | bigint | NO | nextval\('leaderboard\_metrics\_id\_seq'::regclass\) | null |
| leaderboard\_metrics | name | character varying | NO | null | null |
| leaderboard\_titles | id | bigint | NO | nextval\('leaderboard\_titles\_id\_seq'::regclass\) | null |
| leaderboard\_titles | metric\_id | bigint | NO | null | null |
| leaderboard\_titles | rank\_from | bigint | NO | null | null |
| leaderboard\_titles | rank\_to | bigint | NO | null | null |
| leaderboard\_titles | title | character varying | NO | null | null |
| limit\_types | id | bigint | NO | nextval\('limit\_types\_id\_seq'::regclass\) | null |
| limit\_types | name | character varying | YES | null | null |
| liquidity\_sources | id | bigint | NO | nextval\('liquidity\_sources\_id\_seq'::regclass\) | null |
| liquidity\_sources | liquidity\_source | character varying | YES | null | null |
| liquidity\_types | id | bigint | NO | nextval\('liquidity\_types\_id\_seq'::regclass\) | null |
| liquidity\_types | liquidity\_type | character varying | YES | null | null |
| match\_fee\_history | match\_id | bigint | NO | null | null |
| match\_fee\_history | user\_id | bigint | NO | null | null |
| match\_fee\_history | fee\_tier\_id | integer | NO | null | null |
| match\_fee\_history | group\_id | bigint | NO | 0 | null |
| match\_fee\_history | volume | numeric | NO | null | null |
| match\_fee\_history | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| matches | id | bigint | NO | nextval\('matches\_id\_seq'::regclass\) | null |
| matches | date | timestamp with time zone | YES | null | null |
| matches | pair\_id | bigint | NO | null | null |
| matches | price | numeric | NO | null | null |
| matches | amount | numeric | NO | null | null |
| matches | seller\_id | bigint | YES | null | null |
| matches | sell\_order\_id | bigint | YES | null | null |
| matches | seller\_liquidity\_type | integer | YES | null | null |
| matches | seller\_liquidity\_source | integer | YES | null | null |
| matches | buyer\_id | bigint | YES | null | null |
| matches | buy\_order\_id | bigint | YES | null | null |
| matches | buyer\_liquidity\_type | integer | YES | null | null |
| matches | buyer\_liquidity\_source | integer | YES | null | null |
| matches | order\_side\_id | integer | YES | null | null |
| matches | taker\_price | numeric | YES | null | null |
| matches | error\_message | character varying | YES | null | null |
| matches | error\_code | character varying | YES | null | null |
| matches | status | integer | YES | null | null |
| matches | custody\_wallet\_id | bigint | YES | null | null |
| matches | tx\_hash | character varying | YES | null | null |
| matches | external\_order\_id | character varying | YES | null | null |
| matches | value | numeric | YES | null | null |
| matches | fill\_amount | numeric | YES | null | null |
| matches | fill\_value | numeric | YES | null | null |
| matches | is\_reprocessing | boolean | YES | false | null |
| matches | filled\_value\_usd | numeric | YES | null | null |
| matches | dex\_only | boolean | YES | false | null |
| matches | network\_pair\_id | bigint | NO | 0 | null |
| matches | filled\_amount\_usd | numeric | YES | null | null |
| matches | fee\_amount | numeric | NO | '0'::numeric | null |
| matches | fee\_currency\_id | bigint | YES | null | null |
| matches | network\_fee\_amount | numeric | NO | '0'::numeric | null |
| matches | network\_fee\_currency\_id | bigint | YES | null | null |
| matches | network\_fee\_usd | numeric | NO | '0'::numeric | null |
| matches | reserved\_amount | numeric | NO | '0'::numeric | null |
| matches | reserved\_currency\_id | bigint | YES | null | null |
| matches | broker\_match\_fee\_amount | numeric | NO | '0'::numeric | null |
| matches | create\_at\_external | timestamp with time zone | YES | null | null |
| motion\_types | id | bigint | NO | nextval\('motion\_types\_id\_seq'::regclass\) | null |
| motion\_types | name | character varying | YES | null | null |
| motion\_types | description | character varying | YES | null | null |
| network\_balances | id | bigint | NO | nextval\('network\_balances\_id\_seq'::regclass\) | null |
| network\_balances | balance | numeric | NO | null | null |
| network\_balances | reserved\_balance | numeric | NO | null | null |
| network\_balances | last\_update | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| network\_balances | last\_balance\_motion\_type\_id | bigint | YES | null | null |
| network\_balances | wallet\_type | integer | YES | null | null |
| network\_balances | currency\_id | bigint | NO | null | null |
| network\_balances | network\_id | bigint | NO | null | null |
| network\_balances | network\_currency\_id | bigint | NO | 0 | null |
| network\_currencies | id | bigint | NO | nextval\('network\_currencies\_id\_seq'::regclass\) | null |
| network\_currencies | currency\_id | bigint | NO | null | null |
| network\_currencies | network\_id | bigint | NO | null | null |
| network\_currencies | address | character varying | NO | null | null |
| network\_currencies | symbol | character varying | NO | null | null |
| network\_currencies | name | character varying | NO | null | null |
| network\_currencies | decimals | integer | NO | null | null |
| network\_currencies | is\_native | boolean | NO | false | null |
| network\_currencies | is\_proxy | boolean | YES | false | null |
| network\_currencies | dex\_only | boolean | YES | false | null |
| network\_currencies | is\_imported | boolean | YES | false | null |
| network\_pairs | id | bigint | NO | nextval\('network\_pairs\_id\_seq'::regclass\) | null |
| network\_pairs | broker\_pair\_id | bigint | YES | null | null |
| network\_pairs | network\_token\_a\_id | bigint | YES | null | null |
| network\_pairs | network\_token\_b\_id | bigint | YES | null | null |
| network\_pairs | network\_id | bigint | YES | null | null |
| network\_pairs | pair\_address | character varying | YES | null | null |
| network\_pairs | liquidity\_source\_id | bigint | YES | null | null |
| network\_pairs | token\_a | character varying | YES | null | null |
| network\_pairs | token\_b | character varying | YES | null | null |
| network\_pairs | flipped | boolean | YES | false | null |
| network\_pairs | pair | character varying | YES | null | null |
| network\_pairs | is\_active | boolean | YES | null | null |
| network\_pairs | protocol | character varying | YES | null | null |
| network\_pairs | liquidity\_ttl\_seconds | bigint | NO | 300 | null |
| network\_pairs | dex\_only | boolean | YES | false | null |
| network\_pairs | fee | integer | NO | 3000 | Pool fee in basis points \(e.g., 3000 = 0.3%, 500 = 0.05%\) |
| networks | id | bigint | NO | nextval\('networks\_id\_seq'::regclass\) | null |
| networks | chain\_id | bigint | YES | null | null |
| networks | name | character varying | NO | null | null |
| networks | active | boolean | NO | false | null |
| networks | description | character varying | YES | null | null |
| networks | is\_cex | boolean | NO | false | null |
| networks | minimal\_deposit\_usd | numeric | YES | '0'::numeric | null |
| networks | minimal\_withdraw\_usd | numeric | YES | '0'::numeric | null |
| networks | is\_testnet | boolean | NO | false | null |
| networks | token\_standard | character varying | YES | null | null |
| networks | processing\_time\_seconds | integer | YES | 300 | null |
| networks | confirmation\_blocks | integer | YES | 20 | null |
| networks | liquidity\_type\_id | integer | YES | null | null |
| networks | liquidity\_source\_id | integer | YES | null | null |
| operation\_types | id | bigint | NO | nextval\('operation\_types\_id\_seq'::regclass\) | null |
| operation\_types | name | character varying | YES | null | null |
| order\_sides | id | integer | NO | nextval\('order\_sides\_id\_seq'::regclass\) | null |
| order\_sides | order\_side | character varying | YES | null | null |
| order\_statuses | id | integer | NO | nextval\('order\_statuses\_id\_seq'::regclass\) | null |
| order\_statuses | order\_status | character varying | YES | null | null |
| order\_types | id | integer | NO | nextval\('order\_types\_id\_seq'::regclass\) | null |
| order\_types | order\_type | character varying | YES | null | null |
| orders | id | integer | NO | nextval\('orders\_id\_seq'::regclass\) | null |
| orders | user\_id | bigint | YES | null | null |
| orders | client\_order\_id | character varying | YES | null | null |
| orders | pair\_id | bigint | YES | null | null |
| orders | wallet\_type | integer | YES | null | null |
| orders | side\_id | integer | YES | null | null |
| orders | type\_id | integer | YES | null | null |
| orders | time\_in\_force\_id | integer | YES | null | null |
| orders | status\_id | integer | YES | null | null |
| orders | price | numeric | YES | '0'::numeric | null |
| orders | quantity | numeric | YES | '0'::numeric | null |
| orders | filled\_price | numeric | YES | '0'::numeric | null |
| orders | unfilled\_amount | numeric | YES | '0'::numeric | null |
| orders | filled\_amount | numeric | YES | '0'::numeric | null |
| orders | filled\_value | numeric | YES | '0'::numeric | null |
| orders | cancelled\_amount | numeric | YES | '0'::numeric | null |
| orders | created\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| orders | updated\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| orders | closed\_at | timestamp with time zone | YES | null | null |
| orders | quote\_quantity | numeric | YES | '0'::numeric | null |
| orders | parent\_order\_id | bigint | YES | 0 | null |
| orders | group\_id | bigint | YES | 0 | null |
| orders | route | character varying | YES | ''::character varying | null |
| orders | is\_processing | boolean | YES | false | null |
| orders | unprocessed\_amount | numeric | YES | '0'::numeric | null |
| orders | fee | numeric | YES | '0'::numeric | null |
| orders | filled\_value\_usd | numeric | YES | '0'::numeric | null |
| orders | saved\_usd | numeric | NO | 0 | null |
| orders | dex\_only | boolean | YES | false | null |
| orders | network\_pair\_id | bigint | NO | 0 | null |
| orders | filter | character varying | YES | ''::character varying | null |
| orders | fee\_currency\_id | bigint | YES | null | null |
| orders | network\_fee\_usd | numeric | NO | '0'::numeric | null |
| orders | reserved\_amount | numeric | NO | '0'::numeric | null |
| orders | reserved\_currency\_id | bigint | YES | null | null |
| orders | network\_fee | numeric | NO | '0'::numeric | null |
| orders | filled\_amount\_usd | numeric | YES | '0'::numeric | null |
| orders | total\_retries | integer | YES | 0 | null |
| orders | is\_retrying | boolean | YES | false | null |
| orders | matches\_reserve\_remaining | numeric | NO | '0'::numeric | null |
| orders\_compare | id | integer | NO | nextval\('orders\_compare\_id\_seq'::regclass\) | null |
| orders\_compare | liquidity\_source | integer | YES | null | null |
| orders\_compare | order\_id | bigint | YES | null | null |
| orders\_compare | profit\_value | numeric | YES | null | null |
| orders\_compare | profit\_value\_usd | numeric | YES | null | null |
| orders\_compare | profit\_percent | numeric | YES | null | null |
| orders\_compare | expected\_price | numeric | YES | null | null |
| orders\_compare | real\_profit\_value | numeric | YES | null | null |
| orders\_compare | real\_profit\_value\_usd | numeric | YES | null | null |
| orders\_compare | real\_profit\_percent | numeric | YES | null | null |
| pairs | id | bigint | NO | nextval\('pairs\_id\_seq'::regclass\) | null |
| pairs | base\_token\_id | bigint | YES | null | null |
| pairs | quote\_token\_id | bigint | YES | null | null |
| pairs | enabled | boolean | YES | false | null |
| pairs | region\_id | integer | NO | 0 | null |
| point\_sources | id | bigint | NO | nextval\('point\_sources\_id\_seq'::regclass\) | null |
| point\_sources | name | character varying | YES | null | null |
| price\_routes | id | bigint | NO | nextval\('price\_routes\_id\_seq'::regclass\) | null |
| price\_routes | currency\_from\_id | bigint | NO | null | null |
| price\_routes | currency\_to\_id | bigint | NO | null | null |
| price\_routes | route | ARRAY | YES | null | null |
| profile\_banners | id | bigint | NO | nextval\('profile\_banners\_id\_seq'::regclass\) | null |
| profile\_banners | name | character varying | YES | null | null |
| profile\_banners | description | character varying | YES | null | null |
| profile\_banners | image\_url | character varying | YES | null | null |
| quest\_result\_statuses | id | bigint | NO | nextval\('quest\_result\_statuses\_id\_seq'::regclass\) | null |
| quest\_result\_statuses | name | character varying | YES | null | null |
| quest\_results | id | bigint | NO | nextval\('quest\_results\_id\_seq'::regclass\) | null |
| quest\_results | quest\_id | bigint | NO | null | null |
| quest\_results | user\_id | bigint | NO | null | null |
| quest\_results | status | integer | YES | 0 | null |
| quest\_results | created\_at | bigint | NO | null | null |
| quest\_results | updated\_at | bigint | NO | null | null |
| quests | id | bigint | NO | nextval\('quests\_id\_seq'::regclass\) | null |
| quests | reward | numeric | NO | null | null |
| quests | usage\_limit | bigint | NO | null | null |
| quests | limit\_type\_id | integer | YES | 0 | null |
| quests | active\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| quests | completed\_at | timestamp with time zone | YES | null | null |
| quests | created\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| quests | is\_enabled | boolean | YES | false | null |
| quests | order\_priority | integer | YES | 0 | null |
| rebalance\_network\_configs | id | bigint | NO | nextval\('rebalance\_network\_configs\_id\_seq'::regclass\) | null |
| rebalance\_network\_configs | currency\_id | bigint | NO | null | null |
| rebalance\_network\_configs | network\_id | bigint | NO | null | null |
| rebalance\_network\_configs | custody\_id | bigint | YES | null | null |
| rebalance\_network\_configs | min\_balance | numeric | NO | null | null |
| rebalance\_network\_configs | target\_balance | numeric | NO | null | null |
| rebalance\_network\_configs | enabled | boolean | NO | true | null |
| rebalance\_routes | id | bigint | NO | nextval\('rebalance\_routes\_id\_seq'::regclass\) | null |
| rebalance\_routes | source\_network\_id | bigint | NO | null | null |
| rebalance\_routes | dest\_network\_id | bigint | NO | null | null |
| rebalance\_routes | dest\_liquidity\_address | character varying | YES | null | null |
| rebalance\_routes | currency\_id | bigint | NO | null | null |
| rebalance\_routes | direct\_transfer\_allowed | boolean | NO | true | null |
| rebalance\_routes | proxy\_rebalance\_custody\_id | bigint | YES | null | null |
| rebalance\_routes | proxy\_network\_id | bigint | YES | null | null |
| rebalance\_routes | min\_transfer\_amount | numeric | YES | null | null |
| rebalance\_routes | max\_transfer\_amount | numeric | YES | null | null |
| rebalance\_routes | enabled | boolean | YES | true | null |
| recovery | value | bigint | YES | null | null |
| recovery | iteration | bigint | YES | null | null |
| recovery | start | bigint | YES | null | null |
| recovery | created\_at | timestamp with time zone | YES | null | null |
| recovery | updated\_at | timestamp with time zone | YES | null | null |
| referral\_fee | id | bigint | NO | nextval\('referral\_fee\_id\_seq'::regclass\) | null |
| referral\_fee | operation\_id | bigint | YES | null | null |
| referral\_fee | operation\_type | integer | YES | null | null |
| referral\_fee | date | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| referral\_fee | currency\_id | bigint | NO | null | null |
| referral\_fee | referral\_fee\_amount | numeric | YES | '0'::numeric | null |
| referral\_fee | referrer\_id | bigint | NO | null | null |
| referral\_fee | referee\_id | bigint | NO | null | null |
| referral\_fee | is\_claimed | boolean | YES | false | null |
| referral\_fee | claimed\_at | timestamp with time zone | YES | null | null |
| referral\_fee | distribution\_level | integer | YES | 1 | null |
| referral\_fee | claim\_id | bigint | YES | null | null |
| referral\_fee | network\_currency\_id | bigint | NO | 0 | null |
| referral\_settings | id | bigint | NO | nextval\('referral\_settings\_id\_seq'::regclass\) | null |
| referral\_settings | operation\_type | integer | NO | null | null |
| referral\_settings | referral\_level | integer | NO | null | null |
| referral\_settings | fee\_percent | numeric | NO | null | null |
| referral\_settings | user\_rank | integer | YES | 0 | null |
| referral\_settings | priority | integer | YES | 1 | null |
| referral\_settings | user\_id | bigint | YES | null | null |
| referral\_settings | points\_percent | numeric | NO | '0'::numeric | null |
| referrals | id | bigint | NO | nextval\('referrals\_id\_seq'::regclass\) | null |
| referrals | referee\_id | bigint | NO | null | null |
| referrals | referrer\_id | bigint | NO | null | null |
| referrals | code | character varying | YES | null | null |
| referrals | rate | integer | YES | null | null |
| referrals | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| statuses | id | bigint | NO | nextval\('statuses\_id\_seq'::regclass\) | null |
| statuses | name | character varying | YES | null | null |
| swap\_fees\_settings | id | bigint | NO | nextval\('swap\_fees\_settings\_id\_seq'::regclass\) | null |
| swap\_fees\_settings | user\_id | bigint | YES | null | null |
| swap\_fees\_settings | pair\_id | bigint | YES | null | null |
| swap\_fees\_settings | priority | integer | YES | 1 | null |
| swap\_fees\_settings | maker\_fee\_percent | numeric | YES | '0'::numeric | null |
| swap\_fees\_settings | taker\_fee\_percent | numeric | YES | '0'::numeric | null |
| swap\_fees\_settings | maker\_compare\_fee\_percent | numeric | YES | '0'::numeric | null |
| swap\_fees\_settings | taker\_compare\_fee\_percent | numeric | YES | 0.3 | null |
| swap\_fees\_settings | title | text | YES | ''::text | null |
| swap\_fees\_settings | level | integer | YES | null | null |
| swap\_fees\_settings | currency\_id | bigint | YES | null | null |
| swap\_fees\_settings | min\_volume | bigint | YES | 0 | null |
| swap\_fees\_settings | is\_enabled | boolean | YES | true | null |
| swap\_fees\_settings | maker\_points\_percent | numeric | YES | '0'::numeric | null |
| swap\_fees\_settings | taker\_points\_percent | numeric | YES | 0.01 | null |
| swap\_fees\_settings | maker\_compare\_points\_percent | numeric | YES | '0'::numeric | null |
| swap\_fees\_settings | taker\_compare\_points\_percent | numeric | YES | 3.00 | null |
| swap\_fees\_settings | operation\_type | integer | NO | 3 | null |
| swap\_fees\_settings | min\_order\_fill\_rate | numeric | YES | 0.97 | null |
| swap\_fees\_settings | order\_fill\_retries | integer | YES | 3 | null |
| time\_in\_forces | id | integer | NO | nextval\('time\_in\_forces\_id\_seq'::regclass\) | null |
| time\_in\_forces | name | character varying | YES | null | null |
| trading\_power | id | bigint | NO | nextval\('trading\_power\_id\_seq'::regclass\) | null |
| trading\_power | user\_rank | integer | YES | null | null |
| trading\_power | trading\_power | numeric | YES | '0'::numeric | null |
| trading\_power | user\_id | bigint | YES | null | null |
| trading\_power | priority | integer | YES | 1 | null |
| transaction | id | bigint | NO | nextval\('transaction\_id\_seq'::regclass\) | null |
| transaction | external\_id | character varying | YES | null | null |
| transaction | custody\_wallet\_id | bigint | YES | null | null |
| transaction | address | character varying | YES | null | null |
| transaction | network | character varying | YES | null | null |
| transaction | tx | character varying | YES | null | null |
| transaction | tx\_type | bigint | YES | null | null |
| transaction | status | bigint | YES | null | null |
| transaction | created\_at | timestamp with time zone | YES | null | null |
| transaction | updated\_at | timestamp with time zone | YES | null | null |
| user\_imported\_pairs | id | bigint | NO | nextval\('user\_imported\_pairs\_id\_seq'::regclass\) | null |
| user\_imported\_pairs | user\_id | bigint | NO | null | null |
| user\_imported\_pairs | network\_pair\_id | bigint | NO | null | null |
| user\_imported\_pairs | created\_at | bigint | NO | null | null |
| user\_monthly\_titles | user\_id | bigint | NO | null | null |
| user\_monthly\_titles | metric\_id | bigint | NO | null | null |
| user\_monthly\_titles | period | date | NO | null | null |
| user\_monthly\_titles | title\_id | bigint | NO | null | null |
| user\_ranks | id | integer | NO | nextval\('user\_ranks\_id\_seq'::regclass\) | null |
| user\_ranks | name | character varying | NO | null | null |
| user\_score\_points | id | bigint | NO | nextval\('user\_points\_id\_seq'::regclass\) | null |
| user\_score\_points | user\_id | bigint | NO | null | null |
| user\_score\_points | amount | numeric | NO | null | null |
| user\_score\_points | source\_id | integer | NO | null | null |
| user\_score\_points | ref\_level | integer | NO | 0 | null |
| user\_score\_points | created\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| user\_score\_points | quest\_id | bigint | NO | 0 | null |
| user\_token\_requests | id | bigint | NO | nextval\('user\_token\_requests\_id\_seq'::regclass\) | null |
| user\_token\_requests | user\_id | bigint | NO | null | null |
| user\_token\_requests | token\_request | character varying | NO | null | null |
| user\_token\_requests | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| user\_trade\_volume | id | integer | NO | nextval\('user\_trade\_volume\_id\_seq'::regclass\) | null |
| user\_trade\_volume | user\_id | bigint | NO | null | null |
| user\_trade\_volume | fee\_tier\_id | integer | NO | null | null |
| user\_trade\_volume | volume | numeric | NO | '0'::numeric | null |
| user\_trade\_volume | updated\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| users | user\_id | bigint | NO | nextval\('users\_user\_id\_seq'::regclass\) | null |
| users | user\_rank | integer | YES | 0 | null |
| voucher\_history | id | bigint | NO | nextval\('voucher\_history\_id\_seq'::regclass\) | null |
| voucher\_history | code | character varying | YES | null | null |
| voucher\_history | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| voucher\_history | user\_id | bigint | YES | null | null |
| voucher\_settings | id | bigint | NO | nextval\('voucher\_settings\_id\_seq'::regclass\) | null |
| voucher\_settings | code | character varying | YES | null | null |
| voucher\_settings | description | character varying | YES | null | null |
| voucher\_settings | value | numeric | NO | null | null |
| voucher\_settings | currency\_id | bigint | NO | null | null |
| voucher\_settings | used | integer | YES | null | null |
| voucher\_settings | count | integer | YES | null | null |
| voucher\_settings | created\_at | timestamp with time zone | NO | CURRENT\_TIMESTAMP | null |
| voucher\_settings | expired\_at | timestamp with time zone | YES | null | null |
| voucher\_settings | active | boolean | YES | false | null |
| wallet\_types | id | bigint | NO | nextval\('wallet\_types\_id\_seq'::regclass\) | null |
| wallet\_types | name | character varying | YES | null | null |
| watchlists | id | bigint | NO | nextval\('watchlists\_id\_seq'::regclass\) | null |
| watchlists | user\_id | bigint | NO | null | null |
| watchlists | currency\_id | bigint | YES | 0 | null |
| watchlists | position | integer | NO | null | null |
| watchlists | created\_at | timestamp with time zone | YES | null | null |
| watchlists | updated\_at | timestamp with time zone | YES | CURRENT\_TIMESTAMP | null |
| watchlists | network\_currency\_id | bigint | YES | 0 | null |
