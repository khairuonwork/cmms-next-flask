import mongoengine as db
from datetime import datetime, timezone

WORKPLACE = ('Workshop A', 'Workshop B')
MACHINE_CONDITIONS = ('Operational', 'Needs Maintenance', 'Out of Service')
MILLING_MACHINE_TYPES = ('CNC-MILL','MANUAL-MILL','VERTICAL-MILL','HORIZONTAL-MILL')
MACHINE_CODE_PREFIXES = {'CNC-MILL':'CNC','MANUAL-MILL':'MAN','VERTICAL-MILL':'VMI','HORIZONTAL-MILL':'HMI'}

class Machines(db.Document):
    machine_type       = db.StringField(required=True)
    machine_name       = db.StringField(required=True)
    machine_condition  = db.StringField(required=True)
    machine_code       = db.StringField(required=True, unique=True)
    location           = db.StringField(required=True, choices=WORKPLACE)
    installation_date  = db.DateTimeField(required=True)
    created_at         = db.DateTimeField()
    updated_at         = db.DateTimeField()

    meta = {'abstract': True}

    def save(self, *args, **kwargs):
        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': str(self.id),
            'machine_type': self.machine_type,
            'machine_name': self.machine_name,
            'machine_condition': self.machine_condition,
            'machine_code': self.machine_code,
            'location': self.location,
            'installation_date': self.installation_date.isoformat() if self.installation_date else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    @property
    def is_operational(self): return self.machine_condition == 'Operational'
    @property
    def needs_maintenance(self): return self.machine_condition == 'Needs Maintenance'
    @property
    def is_out_of_service(self): return self.machine_condition == 'Out of Service'

class MillingMachines(Machines):
    machine_type      = db.StringField(required=True, choices=MILLING_MACHINE_TYPES)
    machine_name      = db.StringField(required=True, default='Milling Machine')
    machine_condition = db.StringField(required=True, choices=MACHINE_CONDITIONS)

    meta = {
        'collection': 'milling_machines',
        'indexes': [
            {'fields': ['machine_code'], 'unique': True, 'name': 'uniq_machine_code'},
            {'fields': ['location'], 'name': 'idx_location'},
            {'fields': ['machine_condition'], 'name': 'idx_machine_condition'},
            {'fields': ['machine_type'], 'name': 'idx_machine_type'},
        ]
    }

    def save(self, *args, **kwargs):
        if not self.machine_code:
            prefix = MACHINE_CODE_PREFIXES.get(self.machine_type, 'MILL')
            location_code = self.location.split()[-1] if self.location else 'X'
            last_machine = MillingMachines.objects(
                machine_type=self.machine_type,
                location=self.location
            ).order_by('-machine_code').first()

            new_number = 1
            if last_machine and last_machine.machine_code:
                try:
                    last_num_str = last_machine.machine_code.split('-')[-1]
                    new_number = int(last_num_str) + 1
                except (IndexError, ValueError):
                    new_number = 1

            new_code_num = str(new_number).zfill(3)
            self.machine_code = f"{prefix}-{location_code}-{new_code_num}"
        return super().save(*args, **kwargs)

    def to_dict(self, include_parts=False):
        data = super().to_dict()
        if include_parts:
            from app.models.part import MillingMachineParts
            parts_qs = MillingMachineParts.objects(machine=self)
            data['parts'] = [p.to_dict() for p in parts_qs]
            data['total_parts'] = parts_qs.count()
        return data

    def get_parts(self, condition=None):
        from app.models.part import MillingMachineParts
        q = {'machine': self}
        if condition: q['parts_condition'] = condition
        return MillingMachineParts.objects(**q)

    def get_new_parts(self):   return self.get_parts('New')
    def get_used_parts(self):  return self.get_parts('Used')
    def get_worn_parts(self):  return self.get_parts('Worn Out')
    def get_broken_parts(self):return self.get_parts('Broken')

    def update_condition(self, new_condition, reason=None):
        if new_condition not in MACHINE_CONDITIONS:
            raise ValueError(f"Invalid condition. Must be one of {MACHINE_CONDITIONS}")
        old = self.machine_condition
        self.machine_condition = new_condition
        self.save()
        return {
            'success': True,
            'message': f'Machine condition updated from {old} to {new_condition}',
            'reason': reason,
            'data': self.to_dict()
        }
