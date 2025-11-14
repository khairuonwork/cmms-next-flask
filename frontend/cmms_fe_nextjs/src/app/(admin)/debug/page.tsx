'use client';

import React, { useEffect, useState } from 'react';
import { getToken, getUserRole, login } from '../../../lib/api';

export default function DebugPage() {
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loginStatus, setLoginStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Check current token and role
    const t = getToken();
    const r = getUserRole();
    setToken(t);
    setRole(r);
  }, []);

  const handleLogin = async () => {
    try {
      setLoading(true);
      setLoginStatus('Logging in...');
      const result = await login('operator1test', 'test123');
      console.log('Login result:', result);
      setLoginStatus(`Login successful! Token: ${getToken()?.substring(0, 40)}...`);
      setToken(getToken());
      setRole(getUserRole());
    } catch (err: any) {
      console.error('Login error:', err);
      setLoginStatus(`Login failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleTestFetch = async () => {
    try {
      setLoading(true);
      const currentToken = getToken();
      console.log('Current token:', currentToken?.substring(0, 40) + '...');
      
      const response = await fetch('http://localhost:5000/api/work-orders/', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentToken}`,
        },
        credentials: 'include',
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', {
        'content-type': response.headers.get('content-type'),
        'access-control-allow-origin': response.headers.get('access-control-allow-origin'),
      });

      const data = await response.json();
      console.log('Data:', data);
      setLoginStatus(`Fetch successful! ${data.data?.length || 0} items`);
    } catch (err: any) {
      console.error('Fetch error:', err);
      setLoginStatus(`Fetch failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Debug Page</h1>

      {!mounted ? (
        <div className="text-center text-gray-500 py-8">Loading...</div>
      ) : (
        <div className="space-y-4 mb-6">
          <div className="p-4 bg-gray-100 rounded">
            <h2 className="font-bold mb-2">Current State:</h2>
            <p>Token: {token ? `${token.substring(0, 40)}...` : 'NOT SET'}</p>
            <p>Role: {role || 'NOT SET'}</p>
          </div>

          <div className="p-4 bg-blue-100 rounded">
            <button
              onClick={handleLogin}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 mr-2"
            >
              {loading ? 'Logging in...' : 'Login as Operator'}
            </button>
            <button
              onClick={handleTestFetch}
              disabled={loading || !token}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-gray-400"
            >
              {loading ? 'Fetching...' : 'Test Fetch Work Orders'}
            </button>
          </div>

          {loginStatus && (
            <div className="p-4 bg-yellow-100 rounded">
              <p className="font-mono text-sm">{loginStatus}</p>
            </div>
          )}
        </div>
      )}

      <div className="p-4 bg-gray-200 rounded">
        <h2 className="font-bold mb-2">Environment:</h2>
        <p>NEXT_PUBLIC_API_URL: {process.env.NEXT_PUBLIC_API_URL}</p>
        <p>Frontend URL: {mounted ? window.location.href : 'N/A'}</p>
        <p>Backend URL: http://localhost:5000</p>
      </div>
    </div>
  );
}
