# app/__init__.py
import os
from flask import Flask
from flask_cors import CORS
from mongoengine import connect
from config import Config
from flask_jwt_extended import JWTManager
from app.routes.auth_controller import auth_bp
from app.routes.machines_controller import bp as machines_bp
from app.routes.maintenance_schedule_controller import bp as maintenance_schedule_bp
from app.routes.maintenance_history_controller import bp as maintenance_history_bp
from app.routes.compliance_review_controller import bp as compliance_review_bp
from app.routes.work_order_controller import bp as work_order_bp
from app.routes.inventory_controller import bp as inventory_bp
from app.routes.notification_controller import bp as notification_bp
jwt = JWTManager()

def create_app():
    app = Flask(__name__)
    # Disable strict slashes to prevent redirects
    app.url_map.strict_slashes = False
    
    # Add health check endpoint
    @app.route('/health', methods=['GET'])
    def health_check():
        try:
            from pymongo import MongoClient
            from config import Config
            
            mongo_uri = Config.MONGODB_URI or os.getenv('MONGODB_URI', 'mongodb://localhost:27017')
            client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
            client.server_info()
            
            return {'status': 'healthy', 'database': 'connected'}, 200
        except Exception as e:
            return {'status': 'unhealthy', 'error': str(e)}, 503
    
    app.register_blueprint(auth_bp, url_prefix="/auth")
    # API blueprints
    app.register_blueprint(machines_bp, url_prefix='/api/machines')
    app.register_blueprint(maintenance_schedule_bp, url_prefix='/api/maintenance-schedules')
    app.register_blueprint(maintenance_history_bp, url_prefix='/api/maintenance-history')
    app.register_blueprint(compliance_review_bp, url_prefix='/api/compliance-reviews')
    app.register_blueprint(work_order_bp, url_prefix='/api/work-orders')
    app.register_blueprint(inventory_bp, url_prefix='/api/inventory')
    app.register_blueprint(notification_bp, url_prefix='/api/notifications')
    app.config['JSON_SORT_KEYS'] = Config.JSON_SORT_KEYS
    app.config['SECRET_KEY'] = Config.SECRET_KEY
    app.config['JWT_SECRET_KEY'] =Config.JWT_SECRET_KEY

    mongo_uri = Config.MONGODB_URI or os.getenv('MONGODB_URI', 'mongodb://localhost:27017')
    mongo_db  = Config.MONGODB_DB

    connect(host=mongo_uri, db=mongo_db, tz_aware=True, alias='default')

    # Configure CORS properly for frontend requests
    CORS(app, 
         resources={r"/*": {
             "origins": ["http://localhost:3000", "http://localhost:3001", 
                        "http://127.0.0.1:3000", "http://127.0.0.1:3001",
                        "http://localhost:5173", "http://127.0.0.1:5173"],
             "methods": ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
             "allow_headers": ["Content-Type", "Authorization"],
             "expose_headers": ["Content-Type", "Authorization"],
             "supports_credentials": True,
             "max_age": 86400
         }})
    jwt.init_app(app)

    # Register blueprints nanti di step endpoints
    # from app.api.operator import bp as operator_bp
    # from app.api.supervisor import bp as supervisor_bp
    # app.register_blueprint(operator_bp, url_prefix='/api/operator')
    # app.register_blueprint(supervisor_bp, url_prefix='/api/supervisor')

    return app
