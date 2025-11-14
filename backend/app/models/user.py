import mongoengine as db
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timezone

USER_ROLES = ('supervisor', 'operator', 'unassigned')
WORKPLACE_LOCATION = ('Workshop A', 'Workshop B')

class User(db.Document):
    username           = db.StringField(required=True, unique=True, max_length=50)
    password_hash      = db.StringField(required=True)
    role               = db.StringField(required=True, choices=USER_ROLES, default='unassigned')
    first_name         = db.StringField(required=True, max_length=50)
    last_name          = db.StringField(required=True, max_length=50)
    full_name          = db.StringField(required=True, max_length=100)
    workplace_location = db.StringField(required=True, choices=WORKPLACE_LOCATION)
    created_at         = db.DateTimeField()
    updated_at         = db.DateTimeField()

    meta = {
        'collection': 'users',
        'indexes': [
            {'fields': ['username'], 'unique': True, 'name': 'uniq_username'},
            {'fields': ['role'], 'name': 'idx_role'},
        ]
    }

    def save(self, *args, **kwargs):
        if self.username:
            self.username = self.username.strip()
        self.full_name = f"{self.first_name} {self.last_name}".strip()
        now = datetime.now(timezone.utc)
        if not self.created_at:
            self.created_at = now
        self.updated_at = now
        return super().save(*args, **kwargs)

    def set_password(self, password: str):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    @property
    def is_supervisor(self): return self.role == 'supervisor'
    @property
    def is_operator(self):   return self.role == 'operator'

    def to_dict(self):
        return {
            "id": str(self.id),
            "username": self.username,
            "role": self.role,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "full_name": self.full_name,
            "workplace_location": self.workplace_location,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
