| table\_name | column\_name | data\_type | is\_nullable | column\_default | column\_comment |
| :--- | :--- | :--- | :--- | :--- | :--- |
| enriched\_quote\_logs | id | bigint | NO | nextval\('enriched\_quote\_logs\_id\_seq'::regclass\) | null |
| enriched\_quote\_logs | asset\_in | text | YES | null | null |
| enriched\_quote\_logs | asset\_out | text | YES | null | null |
| enriched\_quote\_logs | group\_order\_id | bigint | NO | null | null |
| enriched\_quote\_logs | status | bigint | NO | null | null |
| enriched\_quote\_logs | amount\_in | text | YES | null | null |
| enriched\_quote\_logs | est\_amount\_out | text | YES | null | null |
| enriched\_quote\_logs | one\_amount\_in | text | YES | null | null |
| enriched\_quote\_logs | one\_amount\_out | text | YES | null | null |
| enriched\_quote\_logs | quote\_id | text | NO | null | null |
| enriched\_quote\_logs | quote\_hash | text | YES | null | null |
| enriched\_quote\_logs | intent\_hash | text | YES | null | null |
| enriched\_quote\_logs | tx\_hash | text | YES | null | null |
| enriched\_quote\_logs | quote\_log\_data | jsonb | NO | null | null |
| enriched\_quote\_logs | orders\_data | jsonb | NO | null | null |
| enriched\_quote\_logs | created\_at | timestamp with time zone | YES | null | null |
| enriched\_quote\_logs | updated\_at | timestamp with time zone | YES | null | null |
| enriched\_quote\_logs | solver\_type | bigint | NO | 1 | null |
| enriched\_quote\_logs | cow\_auction\_id | text | YES | null | null |
| enriched\_quote\_logs | cow\_order\_uid | text | YES | null | null |
| ni\_tx\_swap\_stat | id | bigint | NO | nextval\('ni\_tx\_swap\_stat\_id\_seq'::regclass\) | null |
| ni\_tx\_swap\_stat | tx\_hash | text | YES | null | null |
| ni\_tx\_swap\_stat | quote\_hash | text | YES | null | null |
| ni\_tx\_swap\_stat | intent\_hash | text | YES | null | null |
| ni\_tx\_swap\_stat | asset\_in\_chain | text | YES | null | null |
| ni\_tx\_swap\_stat | maker | text | YES | null | null |
| ni\_tx\_swap\_stat | event\_index | bigint | YES | null | null |
| ni\_tx\_swap\_stat | asset\_in | text | YES | null | null |
| ni\_tx\_swap\_stat | asset\_out | text | YES | null | null |
| ni\_tx\_swap\_stat | asset\_out\_chain | text | YES | null | null |
| ni\_tx\_swap\_stat | amount\_in | text | YES | null | null |
| ni\_tx\_swap\_stat | amount\_out | text | YES | null | null |
| ni\_tx\_swap\_stat | tx\_volume\_usd | text | YES | null | null |
| ni\_tx\_swap\_stat | last\_success\_quot\_est\_amount\_out | text | YES | null | null |
| ni\_tx\_swap\_stat | quot\_success\_response\_count | bigint | NO | 0 | null |
| ni\_tx\_swap\_stat | quot\_fail\_response\_count | bigint | NO | 0 | null |
| ni\_tx\_swap\_stat | quote\_list\_log | jsonb | YES | null | null |
| ni\_tx\_swap\_stat | created\_at | timestamp with time zone | NO | now\(\) | null |
| ni\_tx\_swap\_stat | updated\_at | timestamp with time zone | NO | now\(\) | null |
| ni\_tx\_swap\_stat | block\_number | bigint | NO | 0 | null |
| token\_fees | id | bigint | NO | nextval\('token\_fees\_id\_seq'::regclass\) | null |
| token\_fees | symbol | text | NO | null | null |
| token\_fees | solver\_type\_id | bigint | NO | null | null |
| token\_fees | fee | bigint | NO | null | null |
