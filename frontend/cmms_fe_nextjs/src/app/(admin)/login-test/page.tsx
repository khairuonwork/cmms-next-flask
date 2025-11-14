'use client';

import React, { useState } from 'react';
import { login } from '../../../lib/api';

export default function LoginTestPage() {
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    try {
      setLoading(true);
      setStatus('Attempting login...');
      
      console.log('[LOGIN-TEST] Before login - localStorage token:', localStorage.getItem('auth_token'));
      
      const result = await login('operator1test', 'test123');
      
      console.log('[LOGIN-TEST] After login - result:', result);
      console.log('[LOGIN-TEST] After login - localStorage token:', localStorage.getItem('auth_token'));
      console.log('[LOGIN-TEST] After login - localStorage role:', localStorage.getItem('user_role'));
      
      const token = localStorage.getItem('auth_token');
      const role = localStorage.getItem('user_role');
      
      setStatus(`Login successful!
Token: ${token ? token.substring(0, 40) + '...' : 'NOT SET'}
Role: ${role || 'NOT SET'}
Try fetching: /test-api page`);
    } catch (err: any) {
      console.error('[LOGIN-TEST] Login error:', err);
      setStatus(`Login failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Login Test</h1>
      
      <button
        onClick={handleLogin}
        disabled={loading}
        className="px-6 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 text-lg"
      >
        {loading ? 'Logging in...' : 'Test Login (operator1test)'}
      </button>

      {status && (
        <div className="mt-6 p-4 bg-gray-100 rounded">
          <pre className="whitespace-pre-wrap font-mono text-sm">{status}</pre>
        </div>
      )}

      <div className="mt-8 p-4 bg-yellow-100 rounded">
        <h2 className="font-bold mb-2">Instructions:</h2>
        <ol className="list-decimal list-inside space-y-2 text-sm">
          <li>Click "Test Login" button above</li>
          <li>Open browser DevTools (F12) → Console tab</li>
          <li>Look for [LOGIN-TEST] logs</li>
          <li>Check if token is stored in localStorage</li>
          <li>Then go to /test-api and try fetching work orders</li>
        </ol>
      </div>
    </div>
  );
}
