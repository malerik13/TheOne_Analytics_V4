import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from server.database import get_pools

def check():
    pools = get_pools()
    conn = pools["the_one_core"].getconn()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = 'orders'
            """)
            print("Columns in public.orders:")
            for row in cur.fetchall():
                print(f"- {row[0]} ({row[1]})")
    except Exception as e:
        print("Error:", e)
    finally:
        pools["the_one_core"].putconn(conn)

if __name__ == "__main__":
    check()
