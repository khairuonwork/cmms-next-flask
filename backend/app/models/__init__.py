# app/models/__init__.py
from .user import User, USER_ROLES, WORKPLACE_LOCATION
from .machine import (
    Machines, MillingMachines, WORKPLACE,
    MACHINE_CONDITIONS, MILLING_MACHINE_TYPES, MACHINE_CODE_PREFIXES
)
from .part import (
    Parts, MillingMachineParts,
    PARTS_CONDITIONS, PARTS_MATERIAL,
    MILLING_MACHINE_PARTS, MILLING_MACHINE_PARTS_CODE,
    MILLING_NAME_TO_CODE, MILLING_CODE_TO_NAME,
)
from .inventory import Inventory
from .maintenance_schedule import MaintenanceSchedule, WORKORDER_TYPE, WORKORDER_STATUS
from .work_order import WorkOrder, PartUsage
from .compliance_review import ComplianceReview, REVIEW_STATUS
from .maintenance_history import MaintenanceHistory
from .notification import Notification, NOTIF_STATUS, NOTIF_CATEGORY

__all__ = [
    # user
    'User', 'USER_ROLES', 'WORKPLACE_LOCATION',
    # machine
    'Machines', 'MillingMachines', 'WORKPLACE',
    'MACHINE_CONDITIONS', 'MILLING_MACHINE_TYPES', 'MACHINE_CODE_PREFIXES',
    # part
    'Parts', 'MillingMachineParts', 'PARTS_CONDITIONS', 'PARTS_MATERIAL',
    'MILLING_MACHINE_PARTS', 'MILLING_MACHINE_PARTS_CODE',
    'MILLING_NAME_TO_CODE', 'MILLING_CODE_TO_NAME',
    # inventory & flow
    'Inventory',
    'MaintenanceSchedule', 'WORKORDER_TYPE', 'WORKORDER_STATUS',
    'WorkOrder', 'PartUsage',
    'ComplianceReview', 'REVIEW_STATUS',
    'MaintenanceHistory',
    # notifications
    'Notification', 'NOTIF_STATUS', 'NOTIF_CATEGORY',
]
