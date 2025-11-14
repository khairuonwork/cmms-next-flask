# scripts/seed.py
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
    MaintenanceSchedule,
    WorkOrder,
    ComplianceReview,
    MaintenanceHistory,
    Notification,
    MILLING_NAME_TO_CODE,
)

URI = Config.MONGODB_URI or os.getenv("MONGODB_ATLAS_URI")
DBN = Config.MONGODB_DB  or os.getenv("MONGODB_ATLAS_DB", "cmms_db_flask")

print(f"Seeding to {URI} ...")
connect(host=URI, db=DBN, tz_aware=True, alias='default')

# ---------- helpers ----------
def ensure_user(username: str, role: str, first: str, last: str, 
                workplace: str = "Workshop A", password: str = "secret123"):
    """
    Create or get existing user with proper validation.
    
    Args:
        username: Unique username
        role: User role (supervisor/operator/unassigned)
        first: First name
        last: Last name
        workplace: Workplace location (Workshop A/Workshop B)
        password: Default password
    """
    u = User.objects(username=username).first()
    if not u:
        u = User(
            username=username,
            role=role.lower(),  # 'supervisor' / 'operator'
            first_name=first,
            last_name=last,
            workplace_location=workplace,  # Now required
        )
        u.set_password(password)
        u.save()
        print(f"✓ {role.capitalize()}: {username} @ {workplace} (created)")
    else:
        # Update workplace_location if it's missing (for existing users)
        if not u.workplace_location:
            u.workplace_location = workplace
            u.save()
            print(f"✓ {role.capitalize()}: {username} (updated workplace)")
        else:
            print(f"✓ {role.capitalize()}: {username} @ {u.workplace_location} (existing)")
    return u

def ensure_machine(machine_type: str, location: str, name: str = "Milling Machine"):
    """Create or get existing machine"""
    m = MillingMachines.objects(machine_type=machine_type, location=location).first()
    if not m:
        m = MillingMachines(
            machine_type=machine_type,
            machine_name=name,
            machine_condition="Operational",
            location=location,
            installation_date=datetime(2024, 1, 1, tzinfo=timezone.utc),
        )
        m.save()  # auto-generate machine_code
        print(f"✓ Machine: {m.machine_code} @ {location} (created)")
    else:
        print(f"✓ Machine: {m.machine_code} @ {location} (existing)")
    return m

def ensure_parts_for_machine(machine, default_interval=500):
    """Create parts for a machine if they don't exist"""
    created = 0
    for pname, pcode in MILLING_NAME_TO_CODE.items():
        exists = MillingMachineParts.objects(machine=machine, parts_name=pname).first()
        if exists:
            continue
        part = MillingMachineParts(
            machine=machine,
            parts_name=pname,
            parts_function=f"Function of {pname}",
            parts_material="Steel",
            parts_condition="New",
            parts_quantity=1,
            parts_interval_hours=default_interval,
        )
        # Set pair name<->code to pass validation
        part.set_name_and_code(name=pname)
        part.save()
        created += 1
    
    if created > 0:
        print(f"✓ Parts: {created} parts created for {machine.machine_code}")
    else:
        print(f"✓ Parts: All parts already exist for {machine.machine_code}")
    return created

def snapshot_inventory_for_machine(machine):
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
        print(f"✓ Inventory: {created} snapshots created for {machine.machine_code}")
    else:
        print(f"✓ Inventory: All snapshots already exist for {machine.machine_code}")

def create_schedule(supervisor, operator, machine, wotype: str, desc: str):
    """
    Create a maintenance schedule with proper field mapping.
    This will auto-generate work_order_code and create WorkOrder on save().
    """
    # Check if similar schedule already exists
    existing = MaintenanceSchedule.objects(
        machine=machine,
        work_order_type=wotype,
        supervisor=supervisor
    ).first()
    
    if existing:
        print(f"✓ Schedule: {existing.work_order_code} (existing)")
        return existing
    
    sched = MaintenanceSchedule(
        work_order_type=wotype,
        schedule=datetime.now(timezone.utc) + timedelta(days=1),
        deadline=datetime.now(timezone.utc) + timedelta(days=7),
        machine=machine,
        supervisor=supervisor,
        operator=operator,
        description=desc,
    )
    sched.save()
    print(f"✓ Schedule: {sched.work_order_code} (created)")
    return sched

def get_work_order_for_schedule(schedule):
    """Get or create work order for a schedule"""
    # Try both possible field names
    wo = WorkOrder.objects(schedule=schedule).first()
    if not wo:
        wo = WorkOrder.objects(maintenance_schedule=schedule).first()
    
    if not wo:
        # Create manually if not auto-created
        wo = WorkOrder(
            work_order_code=schedule.work_order_code,
            work_order_type=schedule.work_order_type,
            work_order_status='Issued',
            schedule=schedule,
            machine=schedule.machine,
            supervisor=schedule.supervisor,
            operator=schedule.operator,
            reported_issue=schedule.description or 'Auto-created from schedule'
        )
        wo.save()
        print(f"✓ WorkOrder: {wo.work_order_code} (created)")
    else:
        print(f"✓ WorkOrder: {wo.work_order_code} (existing)")
    
    return wo

def simulate_operator_to_pending_review(wo, note="Performed inspection and adjusted alignment."):
    """Simulate operator completing work and submitting for review"""
    # Check correct field name: work_order_status (not status)
    if wo.work_order_status == "Pending Review":
        print(f"✓ WorkOrder: {wo.work_order_code} already in Pending Review")
        return wo
    
    # Start work (use the model method if available)
    if wo.work_order_status == "Issued":
        wo.start()  # This will set work_order_status to 'In Progress' and started_at
        print(f"✓ WorkOrder: {wo.work_order_code} → In Progress")
    
    # Submit for review (use the model method)
    wo.submit_for_review(
        notes=note,
        actions_taken="Completed all checklist items. Ready for supervisor review."
    )
    print(f"✓ WorkOrder: {wo.work_order_code} → Pending Review")
    
    return wo

def review_and_decide(wo, reviewer, approve=True):
    """Create compliance review and approve/reject work order"""
    # Check if review already exists
    existing_review = ComplianceReview.objects(work_order=wo).first()
    if existing_review:
        print(f"✓ Review: {wo.work_order_code} already reviewed ({existing_review.status})")
        return existing_review
    
    cr = ComplianceReview(work_order=wo, reviewer=reviewer)
    cr.save()
    
    if approve:
        cr.approve(
            findings="Checklist OK. Spindle runout within tolerance.",
            actions="Schedule next preventive in 30 days.",
            comments="All good. Work completed satisfactorily."
        )
        print(f"✓ Review: {wo.work_order_code} APPROVED → WO Completed")
    else:
        cr.reject(
            findings="Spindle imbalance detected during inspection.",
            actions="Re-balance spindle, recheck vibration levels",
            correction_action="Please re-balance the spindle assembly and verify vibration readings are within spec.",
            comments="Return to operator for correction",
            reason="Need corrective action before acceptance"
        )
        print(f"✓ Review: {wo.work_order_code} REJECTED → WO Re-issued")
    
    return cr

# ---------- main ----------
def main():
    print("\n" + "="*60)
    print("Starting CMMS Database Seeding")
    print("="*60 + "\n")
    
    # Create users with proper workplace locations
    print("→ Creating Users...")
    sup1 = ensure_user("supervisor1", "Supervisor", "John", "Smith", "Workshop A")
    sup2 = ensure_user("supervisor2", "Supervisor", "Jane", "Doe", "Workshop B")
    op1  = ensure_user("operator1", "Operator", "Mike", "Johnson", "Workshop A")
    op2  = ensure_user("operator2", "Operator", "Sarah", "Williams", "Workshop B")
    print()
    
    # Create machines
    print("→ Creating Machines...")
    m1 = ensure_machine("CNC-MILL", "Workshop A", "CNC Mill A1")
    m2 = ensure_machine("MANUAL-MILL", "Workshop B", "Manual Mill B1")
    print()
    
    # Create parts and inventory
    print("→ Creating Parts...")
    ensure_parts_for_machine(m1)
    ensure_parts_for_machine(m2)
    print()
    
    print("→ Creating Inventory Snapshots...")
    snapshot_inventory_for_machine(m1)
    snapshot_inventory_for_machine(m2)
    print()
    
    # Create schedules (match supervisor/operator with machine location)
    print("→ Creating Maintenance Schedules...")
    s1 = create_schedule(sup1, op1, m1, "Preventive", "Monthly check for CNC Mill A")
    s2 = create_schedule(sup2, op2, m2, "Corrective", "Fix minor table alignment")
    print()
    
    # Get/create work orders
    print("→ Processing Work Orders...")
    wo1 = get_work_order_for_schedule(s1)
    wo2 = get_work_order_for_schedule(s2)
    print()
    
    # Simulate operator work
    print("→ Simulating Operator Work...")
    simulate_operator_to_pending_review(wo1, "Completed preventive maintenance. All systems operational.")
    simulate_operator_to_pending_review(wo2, "Adjusted table alignment. Tested with test cuts.")
    print()
    
    # Supervisor reviews
    print("→ Processing Compliance Reviews...")
    review_and_decide(wo1, reviewer=sup1, approve=True)   # Approved → WO Completed
    review_and_decide(wo2, reviewer=sup2, approve=False)  # Rejected → WO Re-issued
    print()
    
    print("="*60)
    print("✅ Seed Complete!")
    print("="*60)
    print("\nYou can now login with:")
    print("  Username: supervisor1 | Password: secret123 | Location: Workshop A")
    print("  Username: supervisor2 | Password: secret123 | Location: Workshop B")
    print("  Username: operator1   | Password: secret123 | Location: Workshop A")
    print("  Username: operator2   | Password: secret123 | Location: Workshop B")
    print("\nSample data created:")
    print(f"  - 4 users (2 supervisors, 2 operators)")
    print(f"  - 2 machines (CNC Mill, Manual Mill)")
    print(f"  - 16 parts (8 per machine)")
    print(f"  - 2 maintenance schedules with work orders")
    print(f"  - 2 compliance reviews (1 approved, 1 rejected)")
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