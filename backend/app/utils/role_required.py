from functools import wraps
from flask_jwt_extended import verify_jwt_in_request, get_jwt
from flask import jsonify

def role_required(allowed_roles):
    """
    Decorator to check if user has required role.
    Usage: @role_required(['supervisor', 'operator'])
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            try:
                # Verify JWT token is present and valid
                verify_jwt_in_request()
                
                # Get claims from token
                claims = get_jwt()
                user_role = claims.get('role')

                # Check if role is in allowed roles
                if not user_role:
                    return jsonify({'msg': 'No role found in token'}), 403
                    
                if user_role not in allowed_roles:
                    return jsonify({
                        'msg': 'Unauthorized: Insufficient permissions',
                        'required_roles': allowed_roles,
                        'your_role': user_role
                    }), 403

                return fn(*args, **kwargs)
                
            except Exception as e:
                return jsonify({
                    'msg': 'Authorization failed',
                    'error': str(e)
                }), 401
                
        return wrapper
    return decorator