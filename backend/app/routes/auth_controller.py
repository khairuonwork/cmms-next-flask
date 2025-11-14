from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.services.auth_services import login_user
from werkzeug.security import generate_password_hash
from app.models.user import User

# Blueprint untuk auth
auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/login', methods=['POST'])
def login():
    """Login endpoint"""
    try:
        data = request.get_json()

        # Validasi input
        if not data:
            return jsonify({"msg": "No data provided"}), 400
            
        if not data.get('username'):
            return jsonify({"msg": "Missing username"}), 400
            
        if not data.get('password'):
            return jsonify({"msg": "Missing password"}), 400

        username = data['username'].strip()
        password = data['password']

        # Proses login
        access_token, error = login_user(username, password)

        if error:
            return jsonify({"msg": error}), 401

        return jsonify({
            "msg": "Login successful",
            "access_token": access_token
        }), 200
        
    except Exception as e:
        return jsonify({"msg": f"Login error: {str(e)}"}), 500


@auth_bp.route('/register', methods=['POST'])
def register():
    """Register new user endpoint"""
    try:
        data = request.get_json()

        # Validasi input
        if not data:
            return jsonify({"msg": "No data provided"}), 400

        required_fields = ['username', 'password', 'role', 'first_name', 'last_name']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            return jsonify({
                "msg": f"Missing required fields: {', '.join(missing_fields)}"
            }), 400

        username = data['username'].strip()
        password = data['password']
        role = data['role']
        first_name = data['first_name'].strip()
        last_name = data['last_name'].strip()
        workplace_location = data.get('workplace_location')

        # Validate role
        from app.models.user import USER_ROLES
        if role not in USER_ROLES:
            return jsonify({
                "msg": f"Invalid role. Must be one of: {', '.join(USER_ROLES)}"
            }), 400

        # Check if user already exists
        if User.objects(username=username).first():
            return jsonify({"msg": "Username already exists"}), 409

        # Hash password
        hashed_password = generate_password_hash(password)

        # Create user
        user = User(
            username=username,
            password_hash=hashed_password,
            role=role,
            first_name=first_name,
            last_name=last_name,
            workplace_location=workplace_location
        )
        user.save()

        return jsonify({
            "msg": "User created successfully",
            "user": {
                "username": user.username,
                "full_name": user.full_name,
                "role": user.role
            }
        }), 201
        
    except Exception as e:
        return jsonify({"msg": f"Registration error: {str(e)}"}), 500


@auth_bp.route('/profile', methods=['GET'])
@jwt_required()
def profile():
    """Get current user profile"""
    try:
        # Get username from JWT identity
        current_username = get_jwt_identity()
        
        # Get additional claims
        claims = get_jwt()
        
        # Fetch user from database
        user = User.objects(username=current_username).first()
        
        if not user:
            return jsonify({"msg": "User not found"}), 404

        # Return user profile
        return jsonify({
            "msg": "Profile retrieved successfully",
            "user": {
                "username": user.username,
                "full_name": user.full_name,
                "role": user.role,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "workplace": user.workplace_location,
                "workplace_location": user.workplace_location,
                "created_at": user.created_at.isoformat() if user.created_at else None
            }
        }), 200
        
    except Exception as e:
        return jsonify({"msg": f"Profile error: {str(e)}"}), 500


@auth_bp.route('/users', methods=['GET'])
@jwt_required()
def get_all_users():
    """Get all users - accessible to all authenticated users"""
    try:
        # Get current user to filter by workplace_location
        current_username = get_jwt_identity()
        current_user = User.objects(username=current_username).first()
        
        if not current_user:
            return jsonify({"msg": "Current user not found"}), 404

        # Get all users from the same workplace_location
        users = User.objects(workplace_location=current_user.workplace_location)

        # Return list of users
        users_data = [
            {
                "id": str(user.id),
                "username": user.username,
                "full_name": user.full_name,
                "role": user.role,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "workplace_location": user.workplace_location,
                "workplace": user.workplace if hasattr(user, 'workplace') else None,
                "created_at": user.created_at.isoformat() if user.created_at else None
            }
            for user in users
        ]

        return jsonify({
            "msg": "Users retrieved successfully",
            "data": users_data,
            "count": len(users_data)
        }), 200
        
    except Exception as e:
        return jsonify({"msg": f"Get users error: {str(e)}"}), 500