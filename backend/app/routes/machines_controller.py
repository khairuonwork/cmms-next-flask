from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models.machine import MillingMachines
from app.models.user import User


def _get_machine(machine_identifier):
    """Helper to get machine by ObjectId or machine_code"""
    try:
        # Try as ObjectId first
        from bson import ObjectId
        if len(machine_identifier) == 24:
            try:
                m = MillingMachines.objects(id=ObjectId(machine_identifier)).first()
                if m:
                    return m
            except:
                pass
        # Fall back to machine_code
        m = MillingMachines.objects(machine_code=machine_identifier).first()
        return m
    except:
        return None


bp = Blueprint('machines', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
def list_machines():
    try:
        include_parts = request.args.get('include_parts', 'false').lower() == 'true'
        
        # Get current user to filter by workplace
        current_user_id = get_jwt_identity()
        # Try to get user by id first, if fails try by username
        user = None
        try:
            from bson import ObjectId
            if isinstance(current_user_id, str) and len(current_user_id) == 24:
                try:
                    user = User.objects(id=ObjectId(current_user_id)).first()
                except:
                    pass
        except:
            pass
        
        # If not found by ObjectId, try by username
        if not user:
            user = User.objects(username=current_user_id).first()
        
        if not user:
            return jsonify({'msg': 'User not found'}), 404
        
        # Filter machines by user's workplace location
        if user.workplace_location:
            qs = MillingMachines.objects(location=user.workplace_location)
        else:
            qs = MillingMachines.objects()
        
        data = [m.to_dict(include_parts=include_parts) for m in qs]
        return jsonify({'msg': 'OK', 'data': data}), 200
    except Exception as e:
        return jsonify({'msg': f'Error listing machines: {str(e)}'}), 500


@bp.route('/<string:machine_id>', methods=['GET'])
@jwt_required()
def get_machine(machine_id):
    try:
        m = _get_machine(machine_id)
        if not m:
            return jsonify({'msg': 'Machine not found'}), 404
        include_parts = request.args.get('include_parts', 'false').lower() == 'true'
        return jsonify({'msg': 'OK', 'data': m.to_dict(include_parts=include_parts)}), 200
    except Exception as e:
        return jsonify({'msg': f'Error retrieving machine: {str(e)}'}), 500


@bp.route('/', methods=['POST'])
@jwt_required()
def create_machine():
    try:
        data = request.get_json() or {}
        required = ['machine_type', 'machine_name', 'machine_condition', 'location', 'installation_date']
        missing = [f for f in required if not data.get(f)]
        if missing:
            return jsonify({'msg': 'Missing fields: ' + ', '.join(missing)}), 400

        m = MillingMachines(
            machine_type=data['machine_type'],
            machine_name=data['machine_name'],
            machine_condition=data['machine_condition'],
            location=data['location'],
            installation_date=data['installation_date']
        )
        m.save()
        return jsonify({'msg': 'Machine created', 'data': m.to_dict()}), 201
    except Exception as e:
        return jsonify({'msg': f'Error creating machine: {str(e)}'}), 500
