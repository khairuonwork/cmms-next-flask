'use client';

import React, { useState, useEffect } from 'react';
import { login, listWorkOrders } from '../../../lib/api';

export default function TestApiPage() {
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);
  const [debugInfo, setDebugInfo] = useState<any>({});

  useEffect(() => {
    setMounted(true);
    setDebugInfo({
      frontendUrl: typeof window !== 'undefined' ? window.location.origin : 'N/A',
      backendUrl: 'http://localhost:5000',
      apiUrl: process.env.NEXT_PUBLIC_API_URL,
      token: typeof window !== 'undefined' ? (localStorage.getItem('auth_token')?.substring(0, 30) + '...' || 'NOT SET') : 'N/A',
    });
  }, []);

  const testRawFetch = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('[TEST] Testing raw fetch to login...');
      
      const response = await fetch('http://localhost:5000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          username: 'operator1test',
          password: 'test123',
        }),
      });

      console.log('[TEST] Response status:', response.status);
      console.log('[TEST] Response headers:', Object.fromEntries(response.headers));

      const data = await response.json();
      console.log('[TEST] Response data:', data);
      
      if (response.ok) {
        // Store token in localStorage
        localStorage.setItem('auth_token', data.access_token);
        setResult({ success: true, token: data.access_token.substring(0, 40) + '...' });
      } else {
        setError(`Error: ${data.msg || 'Unknown error'}`);
      }
    } catch (err: any) {
      console.error('[TEST] Full error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const testApiLibLogin = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('[TEST] Testing API lib login...');
      
      const result = await login('operator1test', 'test123');
      console.log('[TEST] Login result:', result);
      setResult({ success: true, msg: 'Login successful via API lib', token: localStorage.getItem('auth_token')?.substring(0, 40) + '...' });
    } catch (err: any) {
      console.error('[TEST] Login error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const testWorkOrders = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('[TEST] Testing work orders fetch...');
      
      const result = await listWorkOrders();
      console.log('[TEST] Work orders result:', result);
      setResult({ success: true, msg: `Got ${result.data?.length || 0} work orders`, data: result.data });
    } catch (err: any) {
      console.error('[TEST] Work orders error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">API Test Page</h1>
      
      <div className="space-y-3 mb-6">
        <button
          onClick={testRawFetch}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 mr-2"
        >
          {loading ? 'Testing...' : '1. Test Raw Fetch Login'}
        </button>
        
        <button
          onClick={testApiLibLogin}
          disabled={loading}
          className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:bg-gray-400 mr-2"
        >
          {loading ? 'Testing...' : '2. Test API Lib Login'}
        </button>

        <button
          onClick={testWorkOrders}
          disabled={loading}
          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-gray-400"
        >
          {loading ? 'Testing...' : '3. Test Work Orders Fetch'}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-100 text-red-800 rounded border border-red-400">
          <p className="font-bold">Error:</p>
          <p className="font-mono text-sm">{error}</p>
        </div>
      )}

      {result && (
        <div className="mb-4 p-4 bg-green-100 text-green-800 rounded border border-green-400">
          <p className="font-bold">Success:</p>
          <pre className="font-mono text-sm whitespace-pre-wrap">{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}

      <div className="mt-8 p-4 bg-gray-100 rounded">
        <h2 className="font-bold mb-2">Debug Info:</h2>
        {mounted ? (
          <>
            <p>Frontend URL: {debugInfo.frontendUrl}</p>
            <p>Backend URL: {debugInfo.backendUrl}</p>
            <p>NEXT_PUBLIC_API_URL: {debugInfo.apiUrl}</p>
            <p>Token in localStorage: {debugInfo.token}</p>
          </>
        ) : (
          <p className="text-gray-500">Loading...</p>
        )}
      </div>
    </div>
  );
}
