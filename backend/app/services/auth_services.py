from werkzeug.security import check_password_hash
from flask_jwt_extended import create_access_token
from datetime import timedelta
from app.models.user import User

def get_user_by_username(username):
    """Fetch user by username"""
    user = User.objects(username=username).first()
    return user

def verify_user(username, password):
    """Verify user credentials. Returns (user, error_message)"""
    try:
        # Fetch the user by username
        user = get_user_by_username(username)
        
        if not user:
            return None, "User not found"
        
        # Check if the password is correct
        if not check_password_hash(user.password_hash, password):
            return None, "Invalid password"
            
        return user, None
        
    except Exception as e:
        return None, f"Verification error: {str(e)}"

def login_user(username, password):
    """Login user and generate JWT token. Returns (access_token, error_message)"""
    user, error = verify_user(username, password)
    
    if error:
        return None, error

    # Use the username as identity (string, not dict)
    identity = user.username

    # Add additional claims for role-based access
    additional_claims = {
        "role": user.role,
        "user_id": str(user.id),
        "full_name": user.full_name  # Add full_name to claims
    }

    # Create the access token
    try:
        access_token = create_access_token(
            identity=identity,
            additional_claims=additional_claims,
            expires_delta=timedelta(hours=12)
        )
        return access_token, None
    except Exception as e:
        return None, f"Token generation error: {str(e)}"