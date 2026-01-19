import psycopg2

DB_CORE = {
    "host": "10.50.0.2",
    "user": "the_one_core_ro",
    "password": "fekT_GNd18Bl3a32",
    "database": "the_one_core"
}

def rank_pairs():
    try:
        conn = psycopg2.connect(**DB_CORE)
        cur = conn.cursor()
        
        # Ranking by total filled value USD would be better, but count is faster.
        # Let's use count for "popularity".
        query = """
        SELECT
            p.id,
            c_base.symbol || '/' || c_quote.symbol as pair_name,
            COUNT(o.id) as order_count,
            p.region_id
        FROM pairs p
        JOIN currencies c_base ON p.base_token_id = c_base.id
        JOIN currencies c_quote ON p.quote_token_id = c_quote.id
        LEFT JOIN orders o ON p.id = o.pair_id
        WHERE
            p.region_id IN (1, 2, 3, 4, 5)
            AND (c_base.symbol IN ('USDT', 'USDC') OR c_quote.symbol IN ('USDT', 'USDC'))
            AND p.enabled = true
        GROUP BY p.id, pair_name, p.region_id
        ORDER BY order_count DESC
        LIMIT 10;
        """
        
        cur.execute(query)
        rows = cur.fetchall()
        
        print(f"{'ID':<5} | {'Pair':<15} | {'Orders':<10} | {'Region'}")
        print("-" * 50)
        if rows:
            for row in rows:
                print(f"{row[0]:<5} | {row[1]:<15} | {row[2]:<10} | {row[3]}")
        else:
            print("No pairs found.")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    rank_pairs()
