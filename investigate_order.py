import psycopg2
import json
import os
from decimal import Decimal

# Load from .env if possible (or hardcode for this one-time script)
DB_BROKER = {
    "host": "10.50.0.2",
    "user": "broker_intents_ro",
    "password": "tGQ_h8cw92dACwJw",
    "database": "broker_intents"
}

DB_CORE = {
    "host": "10.50.0.2",
    "user": "the_one_core_ro",
    "password": "fekT_GNd18Bl3a32",
    "database": "the_one_core"
}

ORDER_ID = 105091

def decimal_default(obj):
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError

def investigate():
    print(f"=== INVESTIGATION REPORT: ORDER {ORDER_ID} ===")
    
    # PHASE 1: BROKER DB
    print("\n[PHASE 1] BROKER DB: enriched_quote_logs")
    try:
        conn = psycopg2.connect(**DB_BROKER)
        cur = conn.cursor()
        cur.execute("SELECT * FROM enriched_quote_logs WHERE group_order_id = %s", (ORDER_ID,))
        colnames = [desc[0] for desc in cur.description]
        row = cur.fetchone()
        if row:
            intent = dict(zip(colnames, row))
            print(f"Asset In: {intent['asset_in']}")
            print(f"Asset Out: {intent['asset_out']}")
            print(f"Estimate (Gross): {intent['est_amount_out']}")
            print(f"Promise (User Net): {intent['one_amount_out']}")
            print(f"Quote ID: {intent['quote_id']}")
            print(f"Status: {intent['status']}")
            
            # Extract from JSON if needed
            quote_data = intent.get('quote_log_data', {})
            hr_est = quote_data.get('hr_est_amount_out')
            hr_promise = quote_data.get('hr_amount_out')
            print(f"HR Est: {hr_est}")
            print(f"HR Promise: {hr_promise}")
        else:
            print("No entry found in enriched_quote_logs.")
            intent = None
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error connecting to Broker DB: {e}")
        intent = None

    # PHASE 2: CORE DB (ORDERS)
    print("\n[PHASE 2] CORE DB: orders")
    core_orders = []
    try:
        conn = psycopg2.connect(**DB_CORE)
        cur = conn.cursor()
        
        cur.execute("SELECT * FROM public.orders WHERE id = %s OR group_id = %s", (ORDER_ID, ORDER_ID))
        colnames = [desc[0] for desc in cur.description]
        rows = cur.fetchall()
        for row in rows:
            order = dict(zip(colnames, row))
            core_orders.append(order)
            print(f"Order ID: {order['id']}")
            print(f"  Side: {order['side_id']} (1=Sell/Ask, 2=Buy/Bid?)")
            print(f"  Type: {order['type_id']} (1=Market, 2=Limit?)")
            print(f"  Status: {order['status_id']}")
            print(f"  Quantity: {order['quantity']}")
            print(f"  Price: {order['price']}")
            print(f"  Filled Amount (Token): {order['filled_amount']}")
            print(f"  Filled Value (Stables): {order['filled_value']}")
            print(f"  Unfilled: {order['unfilled_amount']}")
            print(f"  Value USD: {order['filled_value_usd']}")
            print(f"  Fee USD: {order['network_fee_usd']}")
            print(f"  Group ID: {order['group_id']}")
            print(f"  Pair ID: {order['pair_id']}")
            print(f"  Created At: {order['created_at']}")
            print(f"  Closed At: {order['closed_at']}")
        
        # PHASE 3: CORE DB (MATCHES)
        print("\n[PHASE 3] CORE DB: matches")
        if core_orders:
            order_ids = [o['id'] for o in core_orders]
            cur.execute("SELECT * FROM public.matches WHERE sell_order_id = ANY(%s) OR buy_order_id = ANY(%s)", (order_ids, order_ids))
            colnames = [desc[0] for desc in cur.description]
            matches = cur.fetchall()
            for row in matches:
                m = dict(zip(colnames, row))
                print(f"Match ID: {m['id']}")
                venue_id = m.get('seller_liquidity_source') or m.get('buyer_liquidity_source')
                print(f"  Venue ID: {venue_id}")
                print(f"  Side ID: {m['order_side_id']}")
                print(f"  Amount: {m['amount']}")
                print(f"  Price: {m['price']}")
                print(f"  Value: {m['value']}")
                print(f"  Filled Amount: {m['fill_amount']}")
                print(f"  Filled Value: {m['fill_value']}")
                print(f"  Value USD: {m['filled_value_usd']}")
                print(f"  Tx Hash: {m['tx_hash']}")
                print(f"  Created At: {m['date']}")
        else:
            print("No orders found in Core DB.")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error connecting to Core DB: {e}")

if __name__ == "__main__":
    investigate()
