from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.utils.role_required import role_required
from app.models.compliance_review import ComplianceReview


def _get_review(rv_identifier):
    """Helper to get review by ObjectId or review_code"""
    try:
        # Try as ObjectId first
        from bson import ObjectId
        if len(rv_identifier) == 24:
            try:
                rv = ComplianceReview.objects(id=ObjectId(rv_identifier)).first()
                if rv:
                    return rv
            except:
                pass
        # Fall back to review_code
        rv = ComplianceReview.objects(review_code=rv_identifier).first()
        return rv
    except:
        return None


bp = Blueprint('compliance_reviews', __name__)


@bp.route('/', methods=['GET'])
@jwt_required()
@role_required(['supervisor', 'unassigned'])
def list_reviews():
    try:
        from flask_jwt_extended import get_jwt_identity
        from app.models.user import User
        from bson import ObjectId
        
        # Get current user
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
        
        print(f"[DEBUG] list_reviews: current user = {user.username} (id: {user.id})")
        
        # Fetch reviews assigned to current supervisor only
        try:
            qs = ComplianceReview.objects(reviewer=user)
            print(f"[DEBUG] list_reviews: found {len(qs)} reviews for reviewer {user.username}")
            data = [r.to_dict() for r in qs]
            return jsonify({'msg': 'OK', 'data': data}), 200
        except TimeoutError as te:
            return jsonify({'msg': f'Database timeout: {str(te)}'}), 504
        except Exception as de:
            print(f"[ERROR] list_reviews database query error: {str(de)}")
            return jsonify({'msg': f'Database error: {str(de)}'}), 500
    except Exception as e:
        print(f"[ERROR] list_reviews error: {str(e)}")
        return jsonify({'msg': f'Error listing reviews: {str(e)}'}), 500


@bp.route('/', methods=['POST'])
@jwt_required()
@role_required(['supervisor'])
def create_review():
    try:
        data = request.get_json() or {}
        required = ['work_order', 'reviewer']
        missing = [f for f in required if not data.get(f)]
        if missing:
            return jsonify({'msg': 'Missing fields: ' + ', '.join(missing)}), 400

        rv = ComplianceReview(
            work_order=data['work_order'],
            reviewer=data['reviewer'],
            findings=data.get('findings'),
            actions=data.get('actions'),
            comments=data.get('comments')
        )
        rv.save()
        return jsonify({'msg': 'Review created', 'data': rv.to_dict()}), 201
    except Exception as e:
        return jsonify({'msg': f'Error creating review: {str(e)}'}), 500


@bp.route('/<string:rv_id>/approve', methods=['POST'])
@jwt_required()
@role_required(['supervisor'])
def approve_review(rv_id):
    try:
        rv = _get_review(rv_id)
        if not rv:
            return jsonify({'msg': 'Review not found'}), 404
        payload = request.get_json() or {}
        rv.approve(findings=payload.get('findings'), actions=payload.get('actions'), comments=payload.get('comments'))
        return jsonify({'msg': 'Review approved', 'data': rv.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error approving review: {str(e)}'}), 500


@bp.route('/<string:rv_id>/reject', methods=['POST'])
@jwt_required()
@role_required(['supervisor'])
def reject_review(rv_id):
    try:
        rv = _get_review(rv_id)
        if not rv:
            return jsonify({'msg': 'Review not found'}), 404
        payload = request.get_json() or {}
        rv.reject(findings=payload.get('findings'), actions=payload.get('actions'), correction_action=payload.get('correction_action'), comments=payload.get('comments'), reason=payload.get('reason'))
        return jsonify({'msg': 'Review rejected', 'data': rv.to_dict()}), 200
    except Exception as e:
        return jsonify({'msg': f'Error rejecting review: {str(e)}'}), 500
