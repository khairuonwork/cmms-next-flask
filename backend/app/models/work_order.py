# app/models/work_order.py
import mongoengine as db
from datetime import datetime, timezone

WORKORDER_TYPE   = ('Preventive','Corrective','Inspection','Calibration','Repair','Maintenance')
WORKORDER_STATUS = ('Issued','In Progress','Pending Review','Rework Required','Completed','Cancelled')


class PartUsage(db.EmbeddedDocument):
    part     = db.ReferenceField('MillingMachineParts', required=True)
    quantity = db.IntField(required=True, min_value=1, default=1)
    note     = db.StringField()


class WorkOrder(db.Document):
    work_order_code   = db.StringField(required=True, unique=True)
    work_order_type   = db.StringField(required=True, choices=WORKORDER_TYPE)
    work_order_status = db.StringField(required=True, choices=WORKORDER_STATUS, default='Issued')

    schedule          = db.ReferenceField('MaintenanceSchedule', required=True, reverse_delete_rule=db.CASCADE)
    machine           = db.ReferenceField('MillingMachines', required=True)

    supervisor        = db.ReferenceField('User', required=True)
    operator          = db.ReferenceField('User', required=True)

    reported_issue    = db.StringField()
    actions_taken     = db.StringField()

    submission_notes  = db.StringField()   # form only
    submitted_at      = db.DateTimeField()

    started_at        = db.DateTimeField()
    completed_at      = db.DateTimeField()

    parts_used        = db.EmbeddedDocumentListField(PartUsage, default=[])

    created_at        = db.DateTimeField()
    updated_at        = db.DateTimeField()

    meta = {
        'collection': 'work_orders',
        'indexes': [
            {'fields': ['work_order_code'], 'unique': True, 'name': 'uniq_wo_code'},
            {'fields': ['work_order_status'], 'name': 'idx_wo_status'},
            {'fields': ['machine'], 'name': 'idx_wo_machine'},
            {'fields': ['operator'], 'name': 'idx_wo_operator'},
            {'fields': ['supervisor'], 'name': 'idx_wo_supervisor'},
        ]
    }

    def save(self, *args, **kwargs):
        now = datetime.now(timezone.utc)
        if not self.created_at: self.created_at = now
        self.updated_at = now
        res = super().save(*args, **kwargs)
        # Sinkronkan status ke schedule
        if self.schedule and self.schedule.work_order_status != self.work_order_status:
            self.schedule.update(set__work_order_status=self.work_order_status, set__updated_at=now)
        return res

    # ----- transitions (operator) -----
    def start(self):
        self.work_order_status = 'In Progress'
        if not self.started_at:
            self.started_at = datetime.now(timezone.utc)
        return self.save()

    def submit_for_review(self, notes: str = None, actions_taken: str = None):
        from app.models.compliance_review import ComplianceReview
        from app.models.notification import Notification
        
        self.work_order_status = 'Pending Review'
        if notes:
            self.submission_notes = notes
        if actions_taken:
            self.actions_taken = actions_taken
        self.submitted_at = datetime.now(timezone.utc)
        self.save()
        
        # Auto-create ComplianceReview when work order is submitted
        # Check if review already exists
        try:
            existing_review = ComplianceReview.objects(work_order=self).first()
            if not existing_review:
                # Ensure supervisor is set
                if not self.supervisor:
                    print(f"[ERROR] submit_for_review: Work order {self.work_order_code} has no supervisor!")
                    return self
                    
                cr = ComplianceReview(
                    work_order=self,
                    reviewer=self.supervisor  # Assign to the work order's supervisor
                )
                cr.save()
                print(f"[SUCCESS] ComplianceReview created: {cr.review_code} for {self.work_order_code} with reviewer {self.supervisor.username}")
                
                # Notify supervisor that there's a new review pending
                if self.supervisor:
                    try:
                        Notification.create(
                            recipient=self.supervisor,
                            category='Review',
                            title=f"New Review: {self.work_order_code}",
                            message=f"Work order {self.work_order_code} submitted by {self.operator.full_name if self.operator else 'Operator'}. Ready for review.",
                            work_order=self,
                            review=cr
                        )
                    except Exception as notif_err:
                        print(f"[WARNING] Failed to create notification: {str(notif_err)}")
            else:
                print(f"[INFO] ComplianceReview already exists for {self.work_order_code}")
        except Exception as err:
            print(f"[ERROR] submit_for_review exception: {str(err)}")
            import traceback
            traceback.print_exc()
        
        return self

    def mark_cancelled(self, reason: str = None):
        self.work_order_status = 'Cancelled'
        if reason:
            self.actions_taken = (self.actions_taken or '') + f"\nCancelled: {reason}"
        self.completed_at = datetime.now(timezone.utc)
        return self.save()

    def reopen_to_issued(self, reason: str = None):
        # dipanggil saat review reject
        from app.models.notification import Notification

        self.work_order_status = 'Issued'
        if reason:
            self.actions_taken = (self.actions_taken or '') + f"\nReopened to Issued: {reason}"
        self.save()

        # Notif cadangan (redundan) — primary notif dibuat di ComplianceReview.reject
        if self.operator:
            Notification.create(
                recipient=self.operator,
                title=f"Work Order {self.work_order_code} Reissued",
                message=f"WO kembali ke status 'Issued'. Reason: {reason or '-'}",
                work_order=self
            )
        return self

    def add_part_usage(self, part, qty: int, note: str = None):
        if qty <= 0:
            raise ValueError("qty must be positive")
        self.parts_used.append(PartUsage(part=part, quantity=qty, note=note))
        return self.save()

    def mark_rework(self, reason: str = None):
        from app.models.notification import Notification

        self.work_order_status = 'Rework Required'
        if reason:
            self.actions_taken = (self.actions_taken or '') + f"\nRework: {reason}"
        self.save()

        # Notif rework ke operator
        if self.operator:
            Notification.create(
                recipient=self.operator,
                title=f"Work Order {self.work_order_code}: Rework Required",
                message=f"Rework requested. Reason: {reason or '-'}",
                work_order=self
            )
        return self

    def mark_completed(self):
        self.work_order_status = 'Completed'
        self.completed_at = datetime.now(timezone.utc)
        return self.save()

    def to_dict(self):
        return {
            "id": str(self.id),
            "work_order_code": self.work_order_code,
            "work_order_type": self.work_order_type,
            "work_order_status": self.work_order_status,
            "schedule_id": str(self.schedule.id) if self.schedule else None,
            "machine_code": self.machine.machine_code if self.machine else None,
            "supervisor": self.supervisor.full_name if self.supervisor else None,
            "operator": self.operator.full_name if self.operator else None,
            "reported_issue": self.reported_issue,
            "actions_taken": self.actions_taken,
            "submission_notes": self.submission_notes,
            "submitted_at": self.submitted_at.isoformat() if self.submitted_at else None,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "parts_used": [
                {
                    "part_id": str(pu.part.id) if pu.part else None,
                    "part_code": pu.part.parts_code if pu.part else None,
                    "part_name": pu.part.parts_name if pu.part else None,
                    "quantity": pu.quantity,
                    "note": pu.note
                } for pu in self.parts_used
            ],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
