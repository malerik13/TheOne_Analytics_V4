import sys
import os
import traceback
from datetime import datetime
from dotenv import load_dotenv

# Add project root to path
sys.path.append(os.getcwd())

# Load environment variables (crucial for DB connection)
load_dotenv("server/.env.txt")

try:
    from server.services.analytics import get_pairs_metrics, _SQL_CORE_PAIR_STATS
except ImportError:
    # Fallback if run from a different CWD
    sys.path.append(os.path.join(os.getcwd(), 'server'))
    from server.services.analytics import get_pairs_metrics, _SQL_CORE_PAIR_STATS

# Use the exact timestamps from the failed request
period_a_start = datetime.fromisoformat("2026-01-11T00:00:00+00:00")
period_a_end = datetime.fromisoformat("2026-01-14T00:00:00+00:00")

def run_debug():
    print("--- SQL QUERY STRING ---")
    print(_SQL_CORE_PAIR_STATS)
    print("------------------------")
    try:
        print("--- ATTEMPTING TO RUN QUERY ---")
        # Call the internal service function directly
        # The function is synchronous
        result = get_pairs_metrics(
            start=period_a_start, 
            end=period_a_end
        )
        print("--- SUCCESS ---")
        print(f"Got {len(result)} rows.")
    except Exception:
        print("--- CRASH DETECTED ---")
        traceback.print_exc()

if __name__ == "__main__":
    run_debug()
