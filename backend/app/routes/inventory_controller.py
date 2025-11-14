from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models.inventory import Inventory
from app.models.user import User

bp = Blueprint('inventory', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
def list_inventory():
    try:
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
        
        # Filter inventory by user's workplace location
        if user.workplace_location:
            qs = Inventory.objects(location=user.workplace_location)
        else:
            qs = Inventory.objects()
        
        return jsonify({'msg': 'OK', 'data': [i.to_dict() for i in qs]}), 200
    except Exception as e:
        return jsonify({'msg': f'Error listing inventory: {str(e)}'}), 500


@bp.route('/', methods=['POST'])
@jwt_required()
def create_inventory():
    try:
        data = request.get_json() or {}
        required = ['part']
        missing = [f for f in required if not data.get(f)]
        if missing:
            return jsonify({'msg': 'Missing fields: ' + ', '.join(missing)}), 400

        inv = Inventory(
            part=data['part'],
            location=data.get('location'),
            quantity_snapshot=data.get('quantity_snapshot'),
            status_snapshot=data.get('status_snapshot'),
            interval_snapshot=data.get('interval_snapshot')
        )
        inv.save()
        return jsonify({'msg': 'Inventory created', 'data': inv.to_dict()}), 201
    except Exception as e:
        return jsonify({'msg': f'Error creating inventory: {str(e)}'}), 500


@bp.route('/update-quantity/<part_id>', methods=['PUT'])
@jwt_required()
def update_quantity(part_id):
    """Update inventory quantity for a part - supervisor only"""
    try:
        from bson import ObjectId
        from app.models.part import MillingMachineParts
        
        # Check user role
        current_user_id = get_jwt_identity()
        user = None
        try:
            if isinstance(current_user_id, str) and len(current_user_id) == 24:
                try:
                    user = User.objects(id=ObjectId(current_user_id)).first()
                except:
                    pass
        except:
            pass
        
        if not user:
            user = User.objects(username=current_user_id).first()
        
        if not user:
            return jsonify({'msg': 'User not found'}), 404
        
        # Only supervisor can update
        if user.role != 'supervisor':
            return jsonify({'msg': 'Only supervisor can update inventory'}), 403
        
        data = request.get_json() or {}
        new_quantity = data.get('quantity')
        
        if new_quantity is None:
            return jsonify({'msg': 'Missing quantity field'}), 400
        
        if not isinstance(new_quantity, int) or new_quantity < 0:
            return jsonify({'msg': 'Quantity must be a non-negative integer'}), 400
        
        # Find part by ObjectId
        try:
            part_oid = ObjectId(part_id)
            part = MillingMachineParts.objects(id=part_oid).first()
        except:
            part = None
        
        if not part:
            return jsonify({'msg': 'Part not found'}), 404
        
        # Find inventory by part reference
        inv = Inventory.objects(part=part).first()
        if not inv:
            return jsonify({'msg': 'Inventory item not found'}), 404
        
        # Update quantity and timestamp
        inv.quantity_snapshot = new_quantity
        inv.noted_at = __import__('datetime').datetime.utcnow()
        inv.save()
        
        return jsonify({'msg': 'Quantity updated', 'data': inv.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error updating quantity: {str(e)}'}), 500
