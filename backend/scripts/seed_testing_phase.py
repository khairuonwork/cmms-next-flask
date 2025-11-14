# scripts/seed_testing_phase.py
import os, sys
from datetime import datetime, timezone, timedelta
from dotenv import load_dotenv
from mongoengine import connect

# sys.path & .env
CURRENT_DIR  = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

from config import Config
from app.models import (
    User,
    MillingMachines,
    MillingMachineParts,
    Inventory,
    MILLING_NAME_TO_CODE,
    MILLING_MACHINE_TYPES,
)

URI = Config.MONGODB_URI or os.getenv("MONGODB_ATLAS_URI")
DBN = Config.MONGODB_DB  or os.getenv("MONGODB_ATLAS_DB", "cmms_db_flask")

print(f"Seeding Testing Phase to {URI} ...")
connect(host=URI, db=DBN, tz_aware=True, alias='default')

# ---------- Test Users Data ----------
TEST_USERS = [
    {
        "username": "supervisor1test",
        "password": "test123",
        "role": "supervisor",
        "first_name": "Kresna",
        "last_name": "Wijaya",
        "workplace_location": "Workshop A"
    },
    {
        "username": "operator1test",
        "password": "test123",
        "role": "operator",
        "first_name": "Daffa",
        "last_name": "Khairul",
        "workplace_location": "Workshop A"
    },
    {
        "username": "supervisor2test",
        "password": "test123",
        "role": "supervisor",
        "first_name": "Aqila",
        "last_name": "Bihar",
        "workplace_location": "Workshop B"
    },
    {
        "username": "operator2test",
        "password": "test123",
        "role": "operator",
        "first_name": "Enda",
        "last_name": "Adittia",
        "workplace_location": "Workshop B"
    },
    {
        "username": "supervisor3test",
        "password": "test123",
        "role": "supervisor",
        "first_name": "Anna",
        "last_name": "Hanifah",
        "workplace_location": "Workshop A"
    },
]

# ---------- Helpers ----------
def create_user(user_data):
    """Create a single user"""
    username = user_data["username"]
    
    # Check if user already exists
    existing = User.objects(username=username).first()
    if existing:
        print(f"  ⊗ {user_data['role'].capitalize()}: {username} (already exists, skipped)")
        return existing
    
    # Create new user
    u = User(
        username=username,
        role=user_data["role"],
        first_name=user_data["first_name"],
        last_name=user_data["last_name"],
        workplace_location=user_data["workplace_location"]
    )
    u.set_password(user_data["password"])
    u.save()
    
    print(f"  ✓ {user_data['role'].capitalize()}: {username} ({u.full_name}) @ {u.workplace_location}")
    return u

def create_machines_for_workshop(workshop_location):
    """Create 4 different milling machines for a workshop"""
    machines = []
    
    # Create one of each type
    machine_configs = [
        ("CNC-MILL", f"CNC Mill {workshop_location[-1]}"),
        ("MANUAL-MILL", f"Manual Mill {workshop_location[-1]}"),
        ("VERTICAL-MILL", f"Vertical Mill {workshop_location[-1]}"),
        ("HORIZONTAL-MILL", f"Horizontal Mill {workshop_location[-1]}")
    ]
    
    for machine_type, machine_name in machine_configs:
        # Check if machine already exists
        existing = MillingMachines.objects(
            machine_type=machine_type,
            location=workshop_location
        ).first()
        
        if existing:
            print(f"  ⊗ {existing.machine_code} ({machine_name}) @ {workshop_location} (exists)")
            machines.append(existing)
            continue
        
        # Create new machine
        m = MillingMachines(
            machine_type=machine_type,
            machine_name=machine_name,
            machine_condition="Operational",
            location=workshop_location,
            installation_date=datetime(2024, 1, 1, tzinfo=timezone.utc)
        )
        m.save()
        print(f"  ✓ {m.machine_code} ({machine_name}) @ {workshop_location}")
        machines.append(m)
    
    return machines

def create_parts_for_machine(machine, quantity=10):
    """Create all parts for a machine with specified quantity"""
    created = 0
    updated = 0
    
    for pname, pcode in MILLING_NAME_TO_CODE.items():
        # Check if part already exists
        existing = MillingMachineParts.objects(
            machine=machine,
            parts_name=pname
        ).first()
        
        if existing:
            # Update quantity if different
            if existing.parts_quantity != quantity:
                existing.parts_quantity = quantity
                existing.save()
                updated += 1
            continue
        
        # Create new part
        part = MillingMachineParts(
            machine=machine,
            parts_name=pname,
            parts_function=f"Function of {pname}",
            parts_material="Steel",
            parts_condition="New",
            parts_quantity=quantity,  # Set to 10
            parts_interval_hours=500
        )
        part.set_name_and_code(name=pname)
        part.save()
        created += 1
    
    status_msg = []
    if created > 0:
        status_msg.append(f"{created} created")
    if updated > 0:
        status_msg.append(f"{updated} updated")
    if not status_msg:
        status_msg.append("all exist")
    
    print(f"    → Parts: {', '.join(status_msg)} ({quantity} qty each)")
    return created

def create_inventory_for_machine(machine):
    """Create inventory snapshots for all parts of a machine"""
    parts = MillingMachineParts.objects(machine=machine)
    created = 0
    
    for p in parts:
        # Check if inventory already exists
        existing = Inventory.objects(part=p).first()
        if not existing:
            inv = Inventory(part=p)
            inv.save()
            created += 1
    
    if created > 0:
        print(f"    → Inventory: {created} snapshots created")
    else:
        print(f"    → Inventory: all snapshots exist")

# ---------- Main ----------
def main():
    print("\n" + "="*70)
    print("CMMS Testing Phase - Database Seeding")
    print("="*70 + "\n")
    
    # ========== CREATE USERS ==========
    print("📋 Creating Test Users...")
    print("-" * 70)
    users = {}
    for user_data in TEST_USERS:
        user = create_user(user_data)
        users[user_data["username"]] = user
    print()
    
    # ========== CREATE MACHINES FOR WORKSHOP A ==========
    print("🏭 Creating Machines for Workshop A...")
    print("-" * 70)
    workshop_a_machines = create_machines_for_workshop("Workshop A")
    print()
    
    # ========== CREATE MACHINES FOR WORKSHOP B ==========
    print("🏭 Creating Machines for Workshop B...")
    print("-" * 70)
    workshop_b_machines = create_machines_for_workshop("Workshop B")
    print()
    
    # ========== CREATE PARTS FOR WORKSHOP A MACHINES ==========
    print("🔧 Creating Parts for Workshop A Machines...")
    print("-" * 70)
    for machine in workshop_a_machines:
        print(f"  Machine: {machine.machine_code} ({machine.machine_name})")
        create_parts_for_machine(machine, quantity=10)
        create_inventory_for_machine(machine)
    print()
    
    # ========== CREATE PARTS FOR WORKSHOP B MACHINES ==========
    print("🔧 Creating Parts for Workshop B Machines...")
    print("-" * 70)
    for machine in workshop_b_machines:
        print(f"  Machine: {machine.machine_code} ({machine.machine_name})")
        create_parts_for_machine(machine, quantity=10)
        create_inventory_for_machine(machine)
    print()
    
    # ========== SUMMARY ==========
    print("="*70)
    print("✅ Testing Phase Seed Complete!")
    print("="*70)
    print("\n📊 Summary:")
    print(f"  • Users created: {len(TEST_USERS)}")
    print(f"  • Workshop A machines: {len(workshop_a_machines)}")
    print(f"  • Workshop B machines: {len(workshop_b_machines)}")
    print(f"  • Total machines: {len(workshop_a_machines) + len(workshop_b_machines)}")
    print(f"  • Parts per machine: {len(MILLING_NAME_TO_CODE)} (10 qty each)")
    print(f"  • Total parts: {(len(workshop_a_machines) + len(workshop_b_machines)) * len(MILLING_NAME_TO_CODE)}")
    
    print("\n🔐 Login Credentials (all passwords: test123):")
    print("-" * 70)
    for user_data in TEST_USERS:
        u = users[user_data["username"]]
        print(f"  {user_data['role'].capitalize():12} | {user_data['username']:18} | {u.full_name:20} | {u.workplace_location}")
    
    print("\n🏭 Machines Created:")
    print("-" * 70)
    print("  Workshop A:")
    for m in workshop_a_machines:
        print(f"    • {m.machine_code}: {m.machine_name}")
    print("  Workshop B:")
    for m in workshop_b_machines:
        print(f"    • {m.machine_code}: {m.machine_name}")
    
    print("\n" + "="*70)
    print()

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"\n❌ Seeding failed with error:")
        print(f"   {type(e).__name__}: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)