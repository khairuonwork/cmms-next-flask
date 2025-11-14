#!/bin/bash
# Start Flask backend server
cd /c/Lab/py-projects/big-data/big-data-final-integration/backend
source .venv/Scripts/activate

echo "Starting Flask backend server..."
echo "MongoDB will be connected using .env settings"
echo "Server will run on http://localhost:5000"
echo ""

# Run Flask app
python run.py
