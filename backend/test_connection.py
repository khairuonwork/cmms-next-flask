#!/usr/bin/env python3
"""Test MongoDB connection"""
import os
import sys

# Read .env manually
env_file = '.env'
if os.path.exists(env_file):
    with open(env_file, 'r') as f:
        for line in f:
            if '=' in line and not line.startswith('#'):
                key, value = line.strip().split('=', 1)
                # Remove quotes
                value = value.strip('"').strip("'")
                os.environ[key] = value

uri = os.environ.get('MONGODB_ATLAS_URI')
db_name = os.environ.get('MONGODB_ATLAS_DB')

print(f"MongoDB URI: {uri[:50]}..." if uri else "MongoDB URI: NOT SET")
print(f"Database: {db_name}")

if not uri:
    print("ERROR: MONGODB_ATLAS_URI not set in .env")
    sys.exit(1)

try:
    import pymongo
    from pymongo import MongoClient
    
    print("\nAttempting connection...")
    client = MongoClient(uri, serverSelectionTimeoutMS=10000)
    
    # Try to ping
    client.admin.command('ping')
    print("SUCCESS: Connected to MongoDB!")
    
    # List databases
    dbs = client.list_database_names()
    print(f"Databases: {dbs}")
    
except Exception as e:
    print(f"ERROR: {type(e).__name__}")
    print(f"Message: {str(e)}")
    sys.exit(1)
