from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from app.models.maintenance_history import MaintenanceHistory

bp = Blueprint('maintenance_history', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
def list_history():
    try:
        qs = MaintenanceHistory.objects().order_by('-reviewed_at')
        return jsonify({'msg': 'OK', 'data': [h.to_dict() for h in qs]}), 200
    except Exception as e:
        return jsonify({'msg': f'Error listing history: {str(e)}'}), 500
