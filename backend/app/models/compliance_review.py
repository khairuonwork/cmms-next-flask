# app/models/compliance_review.py
import mongoengine as db
from datetime import datetime, timezone

REVIEW_STATUS = ('Pending', 'Approved', 'Rejected')

class ComplianceReview(db.Document):
    review_code  = db.StringField(unique=True)  # RV-001, RV-002 ...
    work_order   = db.ReferenceField('WorkOrder', required=True, reverse_delete_rule=db.CASCADE)
    reviewer     = db.ReferenceField('User', required=True)  # supervisor yang review

    # status & konten review
    status            = db.StringField(required=True, choices=REVIEW_STATUS, default='Pending')
    findings          = db.StringField()    # temuan saat review
    actions           = db.StringField()    # tindak lanjut / rekomendasi (umum, bisa untuk approved juga)
    correction_action = db.StringField()    # instruksi koreksi saat REJECT (yang harus dilakukan operator)
    comments          = db.StringField()    # catatan tambahan

    decided_at   = db.DateTimeField()       # waktu approve/reject
    created_at   = db.DateTimeField()
    updated_at   = db.DateTimeField()

    meta = {
        'collection': 'compliance_reviews',
        'indexes': [
            {'fields': ['review_code'], 'unique': True, 'name': 'uniq_review_code'},
            {'fields': ['work_order'], 'name': 'idx_review_workorder'},
            {'fields': ['status'], 'name': 'idx_review_status'},
            {'fields': ['created_at'], 'name': 'idx_review_created_at'},
        ]
    }

    # ---------- lifecycle ----------
    def save(self, *args, **kwargs):
        # auto-number review_code
        if not self.review_code:
            last = ComplianceReview.objects.order_by('-review_code').first()
            nxt = 1
            if last and last.review_code:
                try:
                    nxt = int(last.review_code.split('-')[-1]) + 1
                except (IndexError, ValueError):
                    nxt = 1
            self.review_code = f"RV-{str(nxt).zfill(3)}"

        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now
        return super().save(*args, **kwargs)

    # ---------- actions ----------
    def approve(self, *, findings: str = None, actions: str = None, comments: str = None):
        """
        APPROVE:
        - WO -> Completed
        - Catat MaintenanceHistory
        - Kirim notif ke operator & supervisor
        """
        from app.models.notification import Notification
        from app.models.maintenance_history import MaintenanceHistory

        self.status = 'Approved'
        if findings is not None: self.findings = findings
        if actions is not None:  self.actions  = actions
        if comments is not None: self.comments = comments
        # saat approve, correction_action sengaja dibiarkan apa adanya (biasanya None)
        self.decided_at = datetime.now(timezone.utc)
        self.save()

        # update WO
        wo = self.work_order
        wo.mark_completed()

        # tulis history
        MaintenanceHistory.record_from_review(self)

        # notifikasi
        if wo.operator:
            Notification.create(
                recipient=wo.operator,
                category='Review',
                title=f"WO {wo.work_order_code} Approved",
                message=f"Review {self.review_code} disetujui. WO selesai.",
                work_order=wo, review=self
            )
        if wo.supervisor:
            Notification.create(
                recipient=wo.supervisor,
                category='Review',
                title=f"WO {wo.work_order_code} Approved",
                message=f"Anda menyetujui review {self.review_code}.",
                work_order=wo, review=self
            )
        return self

    def reject(
        self,
        *,
        findings: str = None,
        actions: str = None,             # rekomendasi umum (opsional)
        correction_action: str = None,   # instruksi koreksi yang harus dilakukan operator
        comments: str = None,
        reason: str = None
    ):
        """
        REJECT:
        - WO -> balik ke Issued (reopen)
        - Catat MaintenanceHistory
        - Kirim notif ke operator (beserta correction_action / reason), dan supervisor
        """
        from app.models.notification import Notification
        from app.models.maintenance_history import MaintenanceHistory

        self.status = 'Rejected'
        if findings is not None:         self.findings = findings
        if actions is not None:          self.actions  = actions
        if correction_action is not None:self.correction_action = correction_action

        # comments atau reason akan disimpan
        if comments is not None:
            self.comments = comments
        elif reason is not None:
            self.comments = f"Reason: {reason}"

        self.decided_at = datetime.now(timezone.utc)
        self.save()

        # update WO -> Issued
        wo = self.work_order
        wo.reopen_to_issued(reason=reason or comments or correction_action)

        # tulis history
        MaintenanceHistory.record_from_review(self)

        # notifikasi
        operator_msg = (
            f"Review {self.review_code} ditolak. WO kembali ke 'Issued'. "
            f"Correction: {self.correction_action or '-'}; "
            f"Reason: {reason or comments or '-'}"
        )
        if wo.operator:
            Notification.create(
                recipient=wo.operator,
                category='Review',
                title=f"WO {wo.work_order_code} Rejected",
                message=operator_msg,
                work_order=wo, review=self
            )
        if wo.supervisor:
            Notification.create(
                recipient=wo.supervisor,
                category='Review',
                title=f"WO {wo.work_order_code} Rejected",
                message=f"Anda menolak review {self.review_code}.",
                work_order=wo, review=self
            )
        return self

    # ---------- serialization ----------
    def to_dict(self):
        return {
            "id": str(self.id),
            "review_code": self.review_code,
            "work_order_code": self.work_order.work_order_code if self.work_order else None,
            "reviewer": self.reviewer.full_name if self.reviewer else None,
            "status": self.status,
            "findings": self.findings,
            "actions": self.actions,
            "correction_action": self.correction_action,
            "comments": self.comments,
            "decided_at": self.decided_at.isoformat() if self.decided_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
