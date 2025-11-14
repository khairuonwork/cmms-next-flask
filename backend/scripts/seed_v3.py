# scripts/seed-v3.py
import os, sys
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from mongoengine import connect

# Setup paths and env
CURRENT_DIR  = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

from config import Config
from app.models import (
    User,
    MaintenanceSchedule,
    MillingMachines,
)

URI = Config.MONGODB_URI or os.getenv("MONGODB_ATLAS_URI")
DBN = Config.MONGODB_DB  or os.getenv("MONGODB_ATLAS_DB", "cmms_db_flask")

print(f"Seeding Phase V3 to {URI} ...")
connect(host=URI, db=DBN, tz_aware=True, alias='default')

# Helpers

def find_users_by_role_and_location(role, location):
    return list(User.objects(role=role, workplace_location=location))


def create_schedule_for_machine(machine, supervisor, operator, days_ahead=7):
    # schedule date in future
    schedule_dt = datetime.now(timezone.utc) + timedelta(days=days_ahead)
    # Round to midnight UTC to keep deterministic
    schedule_dt = schedule_dt.replace(hour=8, minute=0, second=0, microsecond=0)
    # Check if schedule already exists for this machine around that date
    existing = MaintenanceSchedule.objects(machine=machine, schedule__gte=schedule_dt - timedelta(hours=1), schedule__lte=schedule_dt + timedelta(hours=1)).first()
    if existing:
        print(f"  ⊗ Schedule exists for {machine.machine_code} @ {schedule_dt.date()} (skipped)")
        return existing

    sched = MaintenanceSchedule(
        work_order_type='Preventive',
        schedule=schedule_dt,
        deadline=schedule_dt + timedelta(days=1),
        machine=machine,
        supervisor=supervisor,
        operator=operator,
        description=f"Auto-seeded preventive maintenance for {machine.machine_name}"
    )
    sched.save()
    print(f"  ✓ Created schedule {sched.work_order_code} for {machine.machine_code} on {schedule_dt.date()}")
    return sched


# Main
def main():
    print("\n" + "="*60)
    print("CMMS Seed V3 - Create Maintenance Schedules & Derived Work Orders")
    print("="*60 + "\n")

    # Get all machines grouped by location
    machines = list(MillingMachines.objects())
    if not machines:
        print("No machines found. Run previous seeds first.")
        return

    # Group machines by location
    by_location = {}
    for m in machines:
        loc = m.location or 'Unknown'
        by_location.setdefault(loc, []).append(m)

    total_created = 0

    for loc, machines_in_loc in by_location.items():
        print(f"\nProcessing location: {loc} ({len(machines_in_loc)} machines)")
        # find supervisors and operators in this location
        supervisors = find_users_by_role_and_location('supervisor', loc)
        operators = find_users_by_role_and_location('operator', loc)

        if not supervisors:
            print(f"  ⚠️  No supervisors found for {loc}, skipping schedules for this location.")
            continue
        if not operators:
            print(f"  ⚠️  No operators found for {loc}, skipping schedules for this location.")
            continue

        # Round-robin assign supervisors/operators
        sup_idx = 0
        op_idx = 0
        for idx, machine in enumerate(machines_in_loc):
            sup = supervisors[sup_idx % len(supervisors)]
            op = operators[op_idx % len(operators)]
            # create schedule days ahead spaced per machine
            days_ahead = 3 + (idx % 7)  # stagger dates
            created = create_schedule_for_machine(machine, sup, op, days_ahead=days_ahead)
            if created:
                total_created += 1
            sup_idx += 1
            op_idx += 1

    print("\n" + "="*60)
    print(f"✅ Seed V3 complete. Schedules created/checked: {total_created}")
    print("Note: MaintenanceSchedule.save() auto-creates WorkOrder objects and notifications.")
    print("="*60 + "\n")

if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print(f"Seeding v3 failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
