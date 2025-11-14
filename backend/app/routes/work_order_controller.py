from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.utils.role_required import role_required
from app.models.work_order import WorkOrder

bp = Blueprint('work_orders', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
@role_required(['operator', 'unassigned'])
def list_work_orders():
    try:
        qs = WorkOrder.objects()
        return jsonify({'msg': 'OK', 'data': [w.to_dict() for w in qs]}), 200
    except Exception as e:
        return jsonify({'msg': f'Error listing work orders: {str(e)}'}), 500


def _get_work_order(wo_identifier):
    """Helper to get work order by ObjectId or work_order_code"""
    try:
        # Try as ObjectId first
        from bson import ObjectId
        if len(wo_identifier) == 24:
            try:
                w = WorkOrder.objects(id=ObjectId(wo_identifier)).first()
                if w:
                    return w
            except:
                pass
        # Fall back to work_order_code
        w = WorkOrder.objects(work_order_code=wo_identifier).first()
        return w
    except:
        return None


@bp.route('/<string:wo_id>', methods=['GET'])
@jwt_required()
@role_required(['operator', 'unassigned'])
def get_work_order(wo_id):
    try:
        w = _get_work_order(wo_id)
        if not w:
            return jsonify({'msg': 'Work order not found'}), 404
        return jsonify({'msg': 'OK', 'data': w.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error retrieving work order: {str(e)}'}), 500


@bp.route('/<string:wo_id>/start', methods=['POST'])
@jwt_required()
@role_required(['operator'])
def start_work_order(wo_id):
    try:
        w = _get_work_order(wo_id)
        if not w:
            return jsonify({'msg': 'Work order not found'}), 404
        w.start()
        return jsonify({'msg': 'Work order started', 'data': w.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error starting work order: {str(e)}'}), 500


@bp.route('/<string:wo_id>/submit', methods=['POST'])
@jwt_required()
@role_required(['operator'])
def submit_work_order(wo_id):
    try:
        payload = request.get_json() or {}
        w = _get_work_order(wo_id)
        if not w:
            return jsonify({'msg': 'Work order not found'}), 404
        notes = payload.get('notes')
        actions = payload.get('actions')
        w.submit_for_review(notes=notes, actions_taken=actions)
        return jsonify({'msg': 'Work order submitted for review', 'data': w.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error submitting work order: {str(e)}'}), 500


@bp.route('/<string:wo_id>/complete', methods=['POST'])
@jwt_required()
@role_required(['operator'])
def complete_work_order(wo_id):
    try:
        w = _get_work_order(wo_id)
        if not w:
            return jsonify({'msg': 'Work order not found'}), 404
        w.mark_completed()
        return jsonify({'msg': 'Work order marked completed', 'data': w.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error completing work order: {str(e)}'}), 500
