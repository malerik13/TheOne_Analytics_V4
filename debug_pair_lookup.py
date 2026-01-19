import psycopg2

DB_CORE = {
    "host": "10.50.0.2",
    "user": "the_one_core_ro",
    "password": "fekT_GNd18Bl3a32",
    "database": "the_one_core"
}

def find_pair():
    try:
        conn = psycopg2.connect(**DB_CORE)
        cur = conn.cursor()
        
        query = """
        SELECT
            p.id,
            c_base.symbol as base,
            c_quote.symbol as quote,
            p.enabled
        FROM pairs p
        JOIN currencies c_base ON p.base_token_id = c_base.id
        JOIN currencies c_quote ON p.quote_token_id = c_quote.id
        WHERE 
            (c_base.symbol = 'USDT' AND c_quote.symbol = 'SOL')
            OR 
            (c_base.symbol = 'SOL' AND c_quote.symbol = 'USDT');
        """
        
        cur.execute(query)
        rows = cur.fetchall()
        
        print("=== PAIR SEARCH RESULTS ===")
        if rows:
            for row in rows:
                print(f"ID: {row[0]} | Base: {row[1]} | Quote: {row[2]} | Enabled: {row[3]}")
        else:
            print("No matching pair found.")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    find_pair()
