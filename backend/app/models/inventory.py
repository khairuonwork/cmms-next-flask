import mongoengine as db
from datetime import datetime, timezone

WORKPLACE_LOCATION = ('Workshop A', 'Workshop B')

class Inventory(db.Document):
    part = db.ReferenceField('MillingMachineParts', required=True, reverse_delete_rule=db.CASCADE)
    location = db.StringField(choices=WORKPLACE_LOCATION)
    quantity_snapshot = db.IntField(min_value=0)
    status_snapshot = db.StringField()
    interval_snapshot = db.IntField()  # new field (from parts_interval_hours)
    noted_at = db.DateTimeField()

    created_at = db.DateTimeField()
    updated_at = db.DateTimeField()

    meta = {
        'collection': 'inventories',
        'indexes': [
            {'fields': ['part'], 'name': 'idx_inv_part'},
            {'fields': ['location'], 'name': 'idx_inv_location'},
            {'fields': ['status_snapshot'], 'name': 'idx_inv_status'},
            {'fields': ['noted_at'], 'name': 'idx_inv_noted_at'},
        ]
    }

    def save(self, *args, **kwargs):
        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now

        if not self.noted_at:
            self.noted_at = now
        if not self.location and self.part and self.part.machine:
            self.location = getattr(self.part.machine, 'location', None)
        if self.quantity_snapshot is None and self.part:
            self.quantity_snapshot = self.part.parts_quantity
        if not self.status_snapshot and self.part:
            self.status_snapshot = self.part.parts_condition
        if not self.interval_snapshot and self.part:
            self.interval_snapshot = getattr(self.part, 'parts_interval_hours', None)
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            "id": str(self.id),
            "part_id": str(self.part.id) if self.part else None,
            "machine_code": self.part.machine.machine_code if self.part and self.part.machine else None,
            "part_code": self.part.parts_code if self.part else None,
            "part_name": self.part.parts_name if self.part else None,
            "interval_snapshot": self.interval_snapshot,
            "location": self.location,
            "quantity_snapshot": self.quantity_snapshot,
            "status_snapshot": self.status_snapshot,
            "noted_at": self.noted_at.isoformat() if self.noted_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
