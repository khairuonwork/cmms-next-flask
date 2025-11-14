import mongoengine as db
from datetime import datetime, timezone

PARTS_CONDITIONS = ('New', 'Used', 'Worn Out', 'Broken')
PARTS_MATERIAL   = ('Steel', 'Aluminum', 'Carbide', 'Composite', 'Steel/Plastic', 'Rubber')

MILLING_MACHINE_PARTS = (
    'Spindle Assembly', 'Table', 'Column', 'Knee',
    'Lead Screw (X/Y/Z)', 'V-Belt', 'Coolant Pump', 'Spindle Bearings'
)
MILLING_MACHINE_PARTS_CODE = ('SA','TB','CL','KN','LS','VB','CP','SB')
MILLING_NAME_TO_CODE = dict(zip(MILLING_MACHINE_PARTS, MILLING_MACHINE_PARTS_CODE))
MILLING_CODE_TO_NAME = dict(zip(MILLING_MACHINE_PARTS_CODE, MILLING_MACHINE_PARTS))

class Parts(db.Document):
    parts_name                   = db.StringField(required=True)
    parts_function               = db.StringField(required=True)
    parts_material               = db.StringField(required=True)
    parts_condition              = db.StringField(required=True)
    parts_quantity               = db.IntField(required=True, min_value=0)
    parts_code                   = db.StringField(required=True)
    parts_interval_hours         = db.IntField()
    parts_last_maintenance_date  = db.DateTimeField()
    created_at                   = db.DateTimeField()
    updated_at                   = db.DateTimeField()

    meta = {'abstract': True}

    def save(self, *args, **kwargs):
        for f in ('parts_name','parts_function','parts_material','parts_condition','parts_code'):
            v = getattr(self, f, None)
            if isinstance(v, str):
                setattr(self, f, v.strip())
        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': str(self.id),
            'parts_name': self.parts_name,
            'parts_function': self.parts_function,
            'parts_material': self.parts_material,
            'parts_condition': self.parts_condition,
            'parts_quantity': self.parts_quantity,
            'parts_code': self.parts_code,
            'parts_interval_hours': self.parts_interval_hours,
            'parts_last_maintenance_date': self.parts_last_maintenance_date.isoformat() if self.parts_last_maintenance_date else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

    @property
    def is_new(self):      return self.parts_condition == 'New'
    @property
    def is_used(self):     return self.parts_condition == 'Used'
    @property
    def is_worn_out(self): return self.parts_condition == 'Worn Out'
    @property
    def is_broken(self):   return self.parts_condition == 'Broken'
    @property
    def needs_replacement(self): return self.is_worn_out or self.is_broken

    def update_condition(self, new_condition: str):
        if new_condition not in PARTS_CONDITIONS:
            raise ValueError(f"Invalid condition. Must be one of {PARTS_CONDITIONS}")
        old = self.parts_condition
        self.parts_condition = new_condition
        self.save()
        return {'success': True, 'message': f'Part condition updated from {old} to {new_condition}', 'data': self.to_dict()}

    def update_quantity(self, quantity_change: int):
        new_qty = (self.parts_quantity or 0) + quantity_change
        if new_qty < 0:
            return {'success': False, 'message': 'Quantity cannot be negative'}
        self.parts_quantity = new_qty
        self.save()
        return {'success': True, 'message': f'Quantity updated to {self.parts_quantity}', 'data': self.to_dict()}

class MillingMachineParts(Parts):
    machine          = db.ReferenceField('MillingMachines', required=True, reverse_delete_rule=db.CASCADE)
    parts_name       = db.StringField(required=True, choices=MILLING_MACHINE_PARTS)
    parts_material   = db.StringField(required=True, choices=PARTS_MATERIAL)
    parts_condition  = db.StringField(required=True, choices=PARTS_CONDITIONS)
    parts_code       = db.StringField(required=True, choices=MILLING_MACHINE_PARTS_CODE)

    meta = {
        'collection': 'milling_parts',
        'indexes': [
            {'fields': ['machine'], 'name': 'idx_part_machine'},
            {'fields': ['parts_name'], 'name': 'idx_part_name'},
            {'fields': ['parts_code'], 'name': 'idx_part_code'},
            {'fields': ['parts_material'], 'name': 'idx_part_material'},
            {'fields': ['parts_condition'], 'name': 'idx_part_condition'},
        ]
    }

    def clean(self):
        if self.parts_name in MILLING_NAME_TO_CODE:
            exp_code = MILLING_NAME_TO_CODE[self.parts_name]
            if self.parts_code != exp_code:
                raise db.ValidationError(f"parts_code '{self.parts_code}' tidak match untuk '{self.parts_name}'. Seharusnya '{exp_code}'.")
        if self.parts_code in MILLING_CODE_TO_NAME:
            exp_name = MILLING_CODE_TO_NAME[self.parts_code]
            if self.parts_name != exp_name:
                raise db.ValidationError(f"parts_name '{self.parts_name}' tidak match untuk code '{self.parts_code}'. Seharusnya '{exp_name}'.")

    def set_name_and_code(self, *, name: str = None, code: str = None):
        if name:
            if name not in MILLING_NAME_TO_CODE:
                raise ValueError(f"Invalid parts_name. Must be one of {tuple(MILLING_NAME_TO_CODE.keys())}")
            self.parts_name = name
            self.parts_code = MILLING_NAME_TO_CODE[name]
        elif code:
            if code not in MILLING_CODE_TO_NAME:
                raise ValueError(f"Invalid parts_code. Must be one of {MILLING_MACHINE_PARTS_CODE}")
            self.parts_code = code
            self.parts_name = MILLING_CODE_TO_NAME[code]
        else:
            raise ValueError("Provide either 'name' or 'code'.")

    def to_dict(self):
        data = super().to_dict()
        data.update({
            'machine_code': self.machine.machine_code if self.machine else None,
            'machine_name': self.machine.machine_name if self.machine else None,
        })
        return data

    def replace_part(self, new_quantity: int = 1):
        if new_quantity < 0:
            return {'success': False, 'message': 'Quantity cannot be negative'}
        self.parts_condition = 'New'
        self.parts_quantity  = new_quantity
        self.parts_last_maintenance_date = datetime.now(timezone.utc)
        self.save()
        return {'success': True, 'message': f'Part {self.parts_name} has been replaced successfully', 'data': self.to_dict()}

    def mark_as_worn(self):   return self.update_condition('Worn Out')
    def mark_as_broken(self): return self.update_condition('Broken')
    def set_used(self):       return self.update_condition('Used')
