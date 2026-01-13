| id | order\_type |
| :--- | :--- |
| 1 | MARKET |
| 2 | LIMIT |

ddl
-- auto-generated definition
create table order_types
(
    id         serial
        primary key,
    order_type varchar
);

alter table order_types
    owner to core_user;

grant select, update, usage on sequence order_types_id_seq to the_one_core_full;

grant select on sequence order_types_id_seq to the_one_core_ro;

grant delete, insert, references, select, trigger, truncate, update on order_types to the_one_core_full;

grant select on order_types to the_one_core_ro;


