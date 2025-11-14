# scripts/cleanup.py
import os, sys, argparse
from typing import List

# ---- path ke project root dulu, baru import config ----
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from dotenv import load_dotenv
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

from config import Config
from mongoengine import connect
from mongoengine.connection import get_connection

# Fallback masuk akal untuk dev lokal
MONGODB_URI = Config.MONGODB_URI or os.getenv("MONGODB_ATLAS_URI") or "mongodb://localhost:27017"
MONGODB_DB  = Config.MONGODB_DB  or os.getenv("MONGODB_ATLAS_DB")  or "cmms_db_flask"

COLLECTIONS = {
    "users": "users",
    "milling_machines": "milling_machines",
    "milling_parts": "milling_parts",
    "inventories": "inventories",
    "maintenance_schedules": "maintenance_schedules",
    "work_orders": "work_orders",
    "compliance_reviews": "compliance_reviews",
    "maintenance_histories": "maintenance_histories",
    "notifications": "notifications",
}

def parse_args():
    p = argparse.ArgumentParser(description="Cleanup CMMS MongoDB collections")
    p.add_argument("--hard", action="store_true", help="Drop collections (remove docs + indexes)")
    p.add_argument("--yes", "-y", action="store_true", help="Skip confirmation")
    p.add_argument("--only", nargs="*", help=f"Only clean: {', '.join(COLLECTIONS.keys())}")
    return p.parse_args()

def confirm(msg): 
    return input(f"{msg} [y/N]: ").strip().lower() in ("y", "yes")

def ensure_names(names: List[str]) -> List[str]:
    bad = [n for n in names if n not in COLLECTIONS]
    if bad:
        raise SystemExit(f"Invalid --only: {bad}\nValid: {list(COLLECTIONS.keys())}")
    return names

def main():
    # Pastikan DB name tersedia
    if not MONGODB_DB:
        raise SystemExit("No database name. Set MONGODB_ATLAS_DB / Config.MONGODB_DB.")

    # Koneksi via MongoEngine
    connect(host=MONGODB_URI, db=MONGODB_DB, tz_aware=True, alias='default')

    # Ambil client & db secara eksplisit (hindari 'No default database defined')
    client = get_connection(alias='default')
    db = client.get_database(MONGODB_DB)
    print(f"Connected to {MONGODB_URI}/{MONGODB_DB}")

    args = parse_args()
    targets = list(COLLECTIONS.keys()) if not args.only else ensure_names(args.only)
    if not targets:
        print("Nothing to clean.")
        return

    mode = "HARD (drop)" if args.hard else "SOFT (delete docs)"
    print("Mode  :", mode)
    print("Scopes:", ", ".join(targets))
    if not args.yes and not confirm("Proceed?"):
        print("Aborted.")
        return

    for name in targets:
        coll_name = COLLECTIONS[name]
        coll = db[coll_name]

        try:
            count = coll.estimated_document_count()
        except Exception:
            count = "?"
        print(f" - {name} ({coll_name}), docs={count}")

        try:
            if args.hard:
                coll.drop()
                print("   dropped ✓")
            else:
                res = coll.delete_many({})
                print(f"   deleted {getattr(res, 'deleted_count', '?')} ✓ (indexes kept)")
        except Exception as e:
            print("   error:", e)

    print("Done.")

if __name__ == "__main__":
    main()
