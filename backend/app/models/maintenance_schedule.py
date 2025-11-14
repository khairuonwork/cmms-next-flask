import mongoengine as db
from datetime import datetime, timezone

WORKORDER_TYPE   = ('Preventive','Corrective','Inspection','Calibration','Repair','Maintenance')
WORKORDER_STATUS = ('Issued','In Progress','Pending Review','Rework Required','Completed','Cancelled')

class MaintenanceSchedule(db.Document):
    work_order_code    = db.StringField(unique=True)  # WO-001 (auto)
    work_order_type    = db.StringField(required=True, choices=WORKORDER_TYPE)
    work_order_status  = db.StringField(required=True, choices=WORKORDER_STATUS, default='Issued')

    schedule           = db.DateTimeField(required=True)
    deadline           = db.DateTimeField(required=True)

    machine            = db.ReferenceField('MillingMachines', required=True)
    machine_location   = db.StringField()  # snapshot lokasi mesin saat penjadwalan
    supervisor         = db.ReferenceField('User', required=True)
    operator           = db.ReferenceField('User', required=True)

    description        = db.StringField()
    created_at         = db.DateTimeField()
    updated_at         = db.DateTimeField()

    meta = {
        'collection': 'maintenance_schedules',
        'indexes': [
            {'fields': ['work_order_code'], 'unique': True, 'name': 'uniq_sched_wo_code'},
            {'fields': ['work_order_status'], 'name': 'idx_sched_status'},
            {'fields': ['schedule'], 'name': 'idx_sched_date'},
            {'fields': ['machine'], 'name': 'idx_sched_machine'},
            {'fields': ['operator'], 'name': 'idx_sched_operator'},
            {'fields': ['supervisor'], 'name': 'idx_sched_supervisor'},
            {'fields': ['machine_location'], 'name': 'idx_sched_machine_location'},
        ]
    }

    def save(self, *args, **kwargs):
        # generate WO code
        if not self.work_order_code:
            last = MaintenanceSchedule.objects.order_by('-work_order_code').first()
            next_num = 1
            if last and last.work_order_code:
                try:
                    next_num = int(last.work_order_code.split('-')[-1]) + 1
                except (IndexError, ValueError):
                    next_num = 1
            self.work_order_code = f"WO-{str(next_num).zfill(3)}"

        # snapshot lokasi mesin
        if self.machine and not self.machine_location:
            self.machine_location = getattr(self.machine, 'location', None)

        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now

        is_new = self.id is None
        res = super().save(*args, **kwargs)

        # saat dibuat pertama kali -> auto create WorkOrder + notify operator
        if is_new:
            self._create_work_order_and_notify()

        return res

    def _create_work_order_and_notify(self):
        from app.models.work_order import WorkOrder
        from app.models.notification import Notification

        wo = WorkOrder(
            work_order_code=self.work_order_code,
            work_order_type=self.work_order_type,
            work_order_status='Issued',
            schedule=self,
            machine=self.machine,
            supervisor=self.supervisor,
            operator=self.operator,
            reported_issue=self.description or 'Auto-created from schedule'
        )
        wo.save()

        # kirim notif ke operator bahwa ada WO baru
        Notification.create(
            recipient=self.operator,
            category='Schedule',
            title=f"Work Order baru: {self.work_order_code}",
            message=f"Anda ditugaskan untuk {self.work_order_type} pada mesin "
                    f"{self.machine.machine_name} ({self.machine.machine_code}). "
                    f"Jadwal: {self.schedule.isoformat()}  Deadline: {self.deadline.isoformat()}",
            schedule=self,
            work_order=wo,
        )

    def cancel_schedule(self, reason=None):
        self.work_order_status = 'Cancelled'
        if reason:
            self.description = (self.description or '') + f"\nCancellation Reason: {reason}"
        self.save()
        return {"success": True, "message": f"{self.work_order_code} cancelled.", "data": self.to_dict()}

    def to_dict(self):
        return {
            "id": str(self.id),
            "work_order_code": self.work_order_code,
            "work_order_type": self.work_order_type,
            "work_order_status": self.work_order_status,
            "schedule": self.schedule.isoformat() if self.schedule else None,
            "deadline": self.deadline.isoformat() if self.deadline else None,
            "machine_code": self.machine.machine_code if self.machine else None,
            "machine_name": self.machine.machine_name if self.machine else None,
            "machine_location": self.machine_location,
            "supervisor": self.supervisor.full_name if self.supervisor else None,
            "operator": self.operator.full_name if self.operator else None,
            "description": self.description,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
