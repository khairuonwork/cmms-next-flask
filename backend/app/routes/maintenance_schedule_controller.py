from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.utils.role_required import role_required
from app.models.maintenance_schedule import MaintenanceSchedule
from app.models.user import User
from app.models.machine import MillingMachines


def _get_schedule(sched_identifier):
    """Helper to get schedule by ObjectId or work_order_code"""
    try:
        # Try as ObjectId first
        from bson import ObjectId
        if len(sched_identifier) == 24:
            try:
                sched = MaintenanceSchedule.objects(id=ObjectId(sched_identifier)).first()
                if sched:
                    return sched
            except:
                pass
        # Fall back to work_order_code
        sched = MaintenanceSchedule.objects(work_order_code=sched_identifier).first()
        return sched
    except:
        return None


bp = Blueprint('maintenance_schedules', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
@role_required(['supervisor', 'unassigned'])
def list_schedules():
    try:
        qs = MaintenanceSchedule.objects()
        return jsonify({'msg': 'OK', 'data': [s.to_dict() for s in qs]}), 200
    except Exception as e:
        return jsonify({'msg': f'Error listing schedules: {str(e)}'}), 500


@bp.route('/', methods=['POST'])
@jwt_required()
@role_required(['supervisor'])
def create_schedule():
    try:
        data = request.get_json() or {}
        # minimal validation
        required = ['work_order_type', 'schedule', 'deadline', 'machine', 'supervisor', 'operator']
        missing = [f for f in required if not data.get(f)]
        if missing:
            return jsonify({'msg': 'Missing fields: ' + ', '.join(missing)}), 400

        # Parse ISO date strings to datetime objects
        from datetime import datetime
        try:
            schedule_dt = datetime.fromisoformat(data['schedule'].replace('Z', '+00:00'))
            deadline_dt = datetime.fromisoformat(data['deadline'].replace('Z', '+00:00'))
        except (ValueError, AttributeError) as e:
            return jsonify({'msg': f'Invalid date format: {str(e)}'}), 400

        sched = MaintenanceSchedule(
            work_order_type=data['work_order_type'],
            schedule=schedule_dt,
            deadline=deadline_dt,
            machine=data['machine'],
            supervisor=data['supervisor'],
            operator=data['operator'],
            description=data.get('description')
        )
        sched.save()
        return jsonify({'msg': 'Schedule created', 'data': sched.to_dict()}), 201
    except Exception as e:
        return jsonify({'msg': f'Error creating schedule: {str(e)}'}), 500


@bp.route('/<string:sched_id>/cancel', methods=['POST'])
@jwt_required()
@role_required(['supervisor'])
def cancel_schedule(sched_id):
    try:
        sched = _get_schedule(sched_id)
        if not sched:
            return jsonify({'msg': 'Schedule not found'}), 404
        reason = (request.get_json() or {}).get('reason')
        res = sched.cancel_schedule(reason=reason)
        return jsonify({'msg': 'Schedule cancelled', 'data': res}), 200
    except Exception as e:
        return jsonify({'msg': f'Error cancelling schedule: {str(e)}'}), 500


@bp.route('/operators-by-workshop/<string:workshop>', methods=['GET'])
@jwt_required()
@role_required(['supervisor'])
def get_operators_by_workshop(workshop):
    """Get all operators in a specific workshop"""
    try:
        operators = User.objects(role='operator', workplace_location=workshop)
        return jsonify({
            'msg': 'OK',
            'data': [{'id': str(o.id), 'full_name': o.full_name, 'username': o.username} for o in operators]
        }), 200
    except Exception as e:
        return jsonify({'msg': f'Error fetching operators: {str(e)}'}), 500


@bp.route('/machines-by-workshop/<string:workshop>', methods=['GET'])
@jwt_required()
@role_required(['supervisor'])
def get_machines_by_workshop(workshop):
    """Get all machines in a specific workshop"""
    try:
        machines = MillingMachines.objects(location=workshop)
        return jsonify({
            'msg': 'OK',
            'data': [{'id': str(m.id), 'machine_code': m.machine_code, 'machine_name': m.machine_name} for m in machines]
        }), 200
    except Exception as e:
        return jsonify({'msg': f'Error fetching machines: {str(e)}'}), 500
