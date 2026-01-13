| id | order\_status |
| :--- | :--- |
| 1 | PENDING |
| 2 | OPEN |
| 3 | CANCELED |
| 4 | PARTIAL\_CANCELED |
| 5 | PARTIAL\_FILLED |
| 6 | FILLED |
| 7 | EXPIRED |
| 8 | FAILED |
| 9 | PROCESSING |

ddl
-- auto-generated definition
create table order_statuses
(
    id           serial
        primary key,
    order_status varchar
);

alter table order_statuses
    owner to core_user;

grant select, update, usage on sequence order_statuses_id_seq to the_one_core_full;

grant select on sequence order_statuses_id_seq to the_one_core_ro;

grant delete, insert, references, select, trigger, truncate, update on order_statuses to the_one_core_full;

grant select on order_statuses to the_one_core_ro;


