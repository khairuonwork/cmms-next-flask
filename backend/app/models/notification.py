import mongoengine as db
from datetime import datetime, timezone

# ---- constants ----
NOTIF_STATUS   = ('unread', 'read', 'archived')
NOTIF_CATEGORY = ('System', 'Schedule', 'WorkOrder', 'Review')

class Notification(db.Document):
    recipient   = db.ReferenceField('User', required=True)   # siapa yang menerima notifikasi
    category    = db.StringField(required=True, choices=NOTIF_CATEGORY, default='System')
    title       = db.StringField(required=True)
    message     = db.StringField()

    status      = db.StringField(required=True, choices=NOTIF_STATUS, default='unread')

    # relasi opsional (biar mudah trace)
    work_order  = db.ReferenceField('WorkOrder', required=False)
    schedule    = db.ReferenceField('MaintenanceSchedule', required=False)
    review      = db.ReferenceField('ComplianceReview', required=False)

    created_at  = db.DateTimeField()
    updated_at  = db.DateTimeField()
    read_at     = db.DateTimeField()

    meta = {
        'collection': 'notifications',
        'indexes': [
            {'fields': ['recipient'], 'name': 'idx_notif_recipient'},
            {'fields': ['status'], 'name': 'idx_notif_status'},
            {'fields': ['category'], 'name': 'idx_notif_category'},
            {'fields': ['created_at'], 'name': 'idx_notif_created_at'},
        ]
    }

    def save(self, *args, **kwargs):
        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now
        # read_at diisi hanya saat mark_read()
        return super().save(*args, **kwargs)

    # ----- helpers -----
    @classmethod
    def create(cls, *, recipient, title, message=None, category='System',
               work_order=None, schedule=None, review=None):
        """Factory singkat supaya mudah dipanggil dari model lain."""
        n = cls(
            recipient=recipient,
            title=title,
            message=message,
            category=category,
            work_order=work_order,
            schedule=schedule,
            review=review,
        )
        n.save()
        return n

    def mark_read(self):
        self.status = 'read'
        self.read_at = datetime.now(timezone.utc)
        return self.save()

    def mark_archived(self):
        self.status = 'archived'
        return self.save()

    # quality-of-life flags
    @property
    def is_unread(self): return self.status == 'unread'
    @property
    def is_read(self):   return self.status == 'read'

    def to_dict(self):
        return {
            "id": str(self.id),
            "recipient": self.recipient.full_name if self.recipient else None,
            "category": self.category,
            "title": self.title,
            "message": self.message,
            "status": self.status,
            "work_order_code": self.work_order.work_order_code if self.work_order else None,
            "schedule_code": self.schedule.work_order_code if self.schedule else None,
            "review_code": self.review.review_code if self.review else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "read_at": self.read_at.isoformat() if self.read_at else None,
        }
