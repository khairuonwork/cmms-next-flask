#!/usr/bin/env python3
"""
Start Flask backend server with MongoDB connection
This script handles environment loading and server startup
"""
import os
import sys
import subprocess

# Load .env file
env_file = os.path.join(os.path.dirname(__file__), '.env')
if os.path.exists(env_file):
    with open(env_file, 'r') as f:
        for line in f:
            if '=' in line and not line.startswith('#'):
                key, value = line.strip().split('=', 1)
                value = value.strip('"').strip("'")
                os.environ[key] = value
                print(f"[ENV] {key}: {value[:30]}..." if len(value) > 30 else f"[ENV] {key}: {value}")

print("\n[INFO] Starting Flask backend server...")
print("[INFO] MongoDB URI:", os.environ.get('MONGODB_ATLAS_URI', 'NOT SET')[:50], "...")
print("[INFO] Database:", os.environ.get('MONGODB_ATLAS_DB', 'NOT SET'))
print("[INFO] Server will run on http://localhost:5000\n")

# Import and run Flask app
try:
    from run import app
    app.run(host='localhost', port=5000, debug=True)
except Exception as e:
    print(f"[ERROR] Failed to start server: {e}")
    sys.exit(1)
