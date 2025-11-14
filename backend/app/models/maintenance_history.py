# app/models/maintenance_history.py
import mongoengine as db
from datetime import datetime, timezone

class MaintenanceHistory(db.Document):
    work_order   = db.ReferenceField('WorkOrder', required=True, reverse_delete_rule=db.CASCADE)
    machine      = db.ReferenceField('MillingMachines', required=True)
    reviewer     = db.ReferenceField('User', required=True)

    status       = db.StringField(required=True, choices=('Approved', 'Rejected'))
    findings     = db.StringField()
    actions      = db.StringField()
    comments     = db.StringField()

    # snapshot tambahan untuk pelaporan
    interval_hours = db.IntField()                     # dari salah satu parts (opsional)
    reviewed_at    = db.DateTimeField()                # waktu review diselesaikan

    created_at     = db.DateTimeField()
    updated_at     = db.DateTimeField()

    meta = {
        'collection': 'maintenance_histories',
        'indexes': [
            {'fields': ['work_order'], 'name': 'idx_hist_workorder'},
            {'fields': ['machine'], 'name': 'idx_hist_machine'},
            {'fields': ['reviewed_at'], 'name': 'idx_hist_date'},
        ]
    }

    def save(self, *args, **kwargs):
        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now
        if not self.reviewed_at:
            self.reviewed_at = now
        return super().save(*args, **kwargs)

    @classmethod
    def record_from_review(cls, review):
        """
        Dipanggil dari ComplianceReview.approve()/reject() untuk menulis histori.
        Aman jika ada field yang None.
        """
        wo = getattr(review, 'work_order', None)
        machine = getattr(wo, 'machine', None) if wo else None

        # coba ambil interval dari part pertama mesin (jika ada)
        interval = None
        try:
            if machine and hasattr(machine, 'get_parts'):
                p = machine.get_parts().first()
                interval = getattr(p, 'parts_interval_hours', None)
        except Exception:
            interval = None

        hist = cls(
            work_order=wo,
            machine=machine,
            reviewer=getattr(review, 'reviewer', None),
            status=getattr(review, 'status', None),
            findings=getattr(review, 'findings', None),
            actions=getattr(review, 'actions', None),
            comments=getattr(review, 'comments', None),
            interval_hours=interval,
            reviewed_at=getattr(review, 'decided_at', datetime.now(timezone.utc)),
        )
        hist.save()
        return hist

    def to_dict(self):
        return {
            "id": str(self.id),
            "work_order": self.work_order.work_order_code if self.work_order else None,
            "machine": self.machine.machine_code if self.machine else None,
            "reviewer": self.reviewer.username if self.reviewer else None,
            "status": self.status,
            "findings": self.findings,
            "actions": self.actions,
            "comments": self.comments,
            "interval_hours": self.interval_hours,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
