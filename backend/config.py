# config.py
import os

class Config:
    MONGODB_URI = os.getenv('MONGODB_ATLAS_URI')
    MONGODB_DB  = os.getenv('MONGODB_ATLAS_DB')
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY')
    SECRET_KEY = os.getenv('SECRET_KEY')
    JSON_SORT_KEYS = False
