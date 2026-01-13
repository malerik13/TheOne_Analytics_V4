import os
import sys
from dotenv import load_dotenv
from psycopg2.extras import RealDictCursor
from datetime import datetime, timedelta

# Add the project root to sys.path to allow imports
sys.path.append(os.getcwd())

from server.database import get_pools

def run_diagnostic():
    # Load environment variables
    load_dotenv(dotenv_path="server/.env.txt")
    
    pools = get_pools()
    # enriched_quote_logs is in broker_intents (broker_conn)
    # orders is in the_one_core (core_conn)
    # Wait, the user query does a JOIN between them.
    # If they are in DIFFERENT databases, a direct JOIN won't work unless they are on the same server/schema accessible to one connection 
    # OR if the query implies they are in the same DB.
    # 
    # Let's check server/database.py again or previous findings.
    # In `analytics.py`, we see TWO pools: `broker_intents` and `the_one_core`.
    # And we see queries like `_SQL_PAIRS_METRICS` querying `public.enriched_quote_logs`.
    # And `_SQL_CORE_ORDERS_STATS` querying `public.orders`.
    # They seem to be treated as separate connections in `analytics.py`.
    #
    # However, the user provided a SINGLE SQL query with a JOIN:
    # `FROM enriched_quote_logs eql LEFT JOIN orders o ON ...`
    #
    # If they are in different DBs, this SQL is impossible to run directly as is via a single cursor if they are truly separate.
    # `analytics.py` fetches from `enriched_quote_logs` then manually aggregates `orders` via a second query and Python mapping.
    #
    # The user might be assuming they are in the same DB or using FDW (Foreign Data Wrapper).
    # But `analytics.py` logic (fetching separately) suggests they are NOT joined in SQL in the app code usually.
    #
    # BUT, wait. `_SQL_ORDER_DETAIL` in `analytics.py` (which I fixed!) DOES a join:
    # `FROM public.enriched_quote_logs el LEFT JOIN public.orders o ON ...`
    #
    # If `_SQL_ORDER_DETAIL` works (which I verified it does), then `enriched_quote_logs` and `orders` MUST be accessible from the SAME connection (likely `broker_conn` or `core_conn`).
    # Let's check which connection executes `_SQL_ORDER_DETAIL`.
    # `get_order_detail` uses `broker_conn` to execute `_SQL_ORDER_DETAIL`.
    # So `public.orders` must be visible to `broker_conn`.
    #
    # So I will use `broker_pool`.
    
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    
    # 1. Fetch Logs from Broker
    sql_broker = """
    SELECT 
        id AS log_id,
        group_order_id AS log_group_id,
        created_at AS log_created,
        quote_log_data->>'hr_amount_out' AS promise
    FROM enriched_quote_logs
    WHERE asset_in = 'BNB' AND asset_out = 'USDT'
      AND created_at > NOW() - INTERVAL '3 days'
    ORDER BY created_at DESC
    LIMIT 5;
    """
    
    try:
        print("--- Step 1: Fetching enriched_quote_logs (Broker) ---")
        logs = []
        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(sql_broker)
            logs = cursor.fetchall()
            print(f"Found {len(logs)} BNB logs.")
            
        if not logs:
            print("No logs found. Exiting.")
            return

        # 2. Extract IDs
        group_ids = [row['log_group_id'] for row in logs if row['log_group_id']]
        print(f"Extracted Group IDs: {group_ids}")
        
        if not group_ids:
            print("No Group IDs found in logs.")
            return

        # 3. Fetch Orders from Core
        sql_core = """
        SELECT 
            group_id, 
            status_id,
            filled_value_usd,
            created_at AS order_created
        FROM orders
        WHERE group_id = ANY(%s);
        """
        
        print("\n--- Step 2: Fetching orders (Core) ---")
        orders_map = {}
        with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(sql_core, (group_ids,))
            rows = cursor.fetchall()
            for r in rows:
                orders_map[r['group_id']] = r
            print(f"Found {len(rows)} matching orders in Core.")

        # 4. Compare
        print("\n--- Step 3: Comparison Analysis ---")
        print(f"{'Log ID':<10} | {'Group ID':<12} | {'In Core?':<10} | {'Status':<8} | {'Volume USD'}")
        print("-" * 65)
        
        for log in logs:
            gid = log['log_group_id']
            if not gid:
                print(f"{log['log_id']:<10} | {'NULL':<12} | {'NO (Null)':<10} | {'-':<8} | {'-'}")
                continue
                
            order = orders_map.get(gid)
            if order:
                found = "YES"
                status = order['status_id']
                vol = order['filled_value_usd']
            else:
                found = "NO"
                status = "-"
                vol = "-"
            
            print(f"{log['log_id']:<10} | {gid:<12} | {found:<10} | {status:<8} | {vol}")

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)

if __name__ == "__main__":
    run_diagnostic()
