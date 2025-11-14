from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models.notification import Notification
from app.models.user import User

bp = Blueprint('notifications', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
def list_notifications():
    """Get all notifications for current user, optionally filtered by status"""
    try:
        current_user_id = get_jwt_identity()
        user = User.objects(username=current_user_id).first()
        if not user:
            return jsonify({'msg': 'User not found'}), 404
        
        status = request.args.get('status', '')  # 'unread', 'read', 'archived'
        
        query = Notification.objects(recipient=user)
        if status:
            query = query(status=status)
        
        # Sort by newest first
        notifications = query.order_by('-created_at')
        
        return jsonify({
            'msg': 'OK',
            'data': [n.to_dict() for n in notifications]
        }), 200
    except Exception as e:
        return jsonify({'msg': f'Error listing notifications: {str(e)}'}), 500


@bp.route('/unread-count', methods=['GET'])
@jwt_required()
def get_unread_count():
    """Get count of unread notifications"""
    try:
        current_user_id = get_jwt_identity()
        user = User.objects(username=current_user_id).first()
        if not user:
            return jsonify({'msg': 'User not found'}), 404
        
        count = Notification.objects(recipient=user, status='unread').count()
        
        return jsonify({'msg': 'OK', 'unread_count': count}), 200
    except Exception as e:
        return jsonify({'msg': f'Error getting unread count: {str(e)}'}), 500


@bp.route('/<string:notif_id>/mark-read', methods=['POST'])
@jwt_required()
def mark_read(notif_id):
    """Mark a notification as read"""
    try:
        from bson import ObjectId
        notif = Notification.objects(id=ObjectId(notif_id)).first()
        if not notif:
            return jsonify({'msg': 'Notification not found'}), 404
        
        notif.mark_read()
        return jsonify({'msg': 'Notification marked as read', 'data': notif.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error marking notification as read: {str(e)}'}), 500


@bp.route('/<string:notif_id>/mark-archived', methods=['POST'])
@jwt_required()
def mark_archived(notif_id):
    """Mark a notification as archived"""
    try:
        from bson import ObjectId
        notif = Notification.objects(id=ObjectId(notif_id)).first()
        if not notif:
            return jsonify({'msg': 'Notification not found'}), 404
        
        notif.mark_archived()
        return jsonify({'msg': 'Notification marked as archived', 'data': notif.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error marking notification as archived: {str(e)}'}), 500
