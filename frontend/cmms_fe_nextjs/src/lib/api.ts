/**
 * API Utility for CMMS Frontend
 * Handles all HTTP requests to backend with JWT token management
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// ==================== Token Management ====================

export function getToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('auth_token');
  }
  return null;
}

export function setToken(token: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('auth_token', token);
  }
}

export function clearToken(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_info');
  }
}

export function getUserRole(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('user_role');
  }
  return null;
}

export function setUserRole(role: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('user_role', role);
  }
}

export function getUserInfo(): any {
  if (typeof window !== 'undefined') {
    const info = localStorage.getItem('user_info');
    return info ? JSON.parse(info) : null;
  }
  return null;
}

export function setUserInfo(info: any): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('user_info', JSON.stringify(info));
  }
}

// ==================== HTTP Helper ====================

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: any;
  headers?: Record<string, string>;
}

async function apiRequest(endpoint: string, options: RequestOptions = {}) {
  const {
    method = 'GET',
    body = null,
    headers = {},
  } = options;

  const token = getToken();
  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method,
    headers: defaultHeaders,
    credentials: 'include',
  };

  if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    config.body = JSON.stringify(body);
  }

  // Timeout support
  const controller = new AbortController();
  const timeout = 15000; // 15s default
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const fullUrl = `${API_BASE_URL}${endpoint}`;
    const tokenStatus = token ? `SET (${token.substring(0, 20)}...)` : 'NOT SET';
    console.log(`[API] ${method} ${endpoint}`, { url: fullUrl, token: tokenStatus, body });
    const response = await fetch(fullUrl, {
      ...config,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      // If 401 Unauthorized, clear token
      if (response.status === 401) {
        clearToken();
      }

      // Try parse JSON error body, fall back to text
      let errorData: any = {};
      try {
        errorData = await response.json();
      } catch (e) {
        try {
          const txt = await response.text();
          errorData = { msg: txt };
        } catch (ee) {
          errorData = { msg: `HTTP ${response.status}` };
        }
      }

      // Create error with status code for frontend to handle
      const err = new Error(errorData.msg || `HTTP ${response.status}`);
      (err as any).status = response.status;
      console.error(`[API] Error ${response.status}:`, errorData.msg);
      throw err;
    }

    // Try parse JSON, but if not JSON return text
    try {
      const parsed = await response.json();
      console.log(`[API] Success:`, parsed);
      // Normalize responses so frontend can always expect { msg?, data? }
      if (Array.isArray(parsed)) {
        return { msg: 'OK', data: parsed };
      }
      if (parsed && typeof parsed === 'object') {
        // If backend returned top-level data field, keep it
        if (Object.prototype.hasOwnProperty.call(parsed, 'data')) {
          return parsed;
        }
        // If backend returned an object without data, wrap it
        return { ...parsed, data: parsed };
      }
      // fallback: return as text under data
      return { msg: 'OK', data: parsed };
    } catch (e) {
      const text = await response.text().catch(() => null);
      return { msg: text || 'OK', data: text };
    }
  } catch (error: any) {
    clearTimeout(timeoutId);
    const errMsg = error?.message || (typeof error === 'string' ? error : JSON.stringify(error));
    console.error(`[API] Error [${method} ${endpoint}]:`, {
      message: errMsg,
      fullUrl: `${API_BASE_URL}${endpoint}`,
      token: token ? 'SET' : 'NOT SET',
      error,
      stack: error?.stack,
      type: typeof error,
    });
    
    // If error is AbortError (timeout)
    if (error?.name === 'AbortError') {
      throw new Error(`Request timeout (15s) for ${endpoint}`);
    }
    
    // Normalize thrown error to Error instance
    const finalError = new Error(errMsg || 'Network error');
    (finalError as any).status = error?.status;
    throw finalError;
  }
}

// ==================== Auth Endpoints ====================

export async function login(username: string, password: string) {
  const response = await apiRequest('/auth/login', {
    method: 'POST',
    body: { username, password },
  });

  // Store token and extract role from JWT
  setToken(response.access_token);

  // Decode JWT to extract claims
  const decoded = decodeToken(response.access_token);
  if (decoded?.role) {
    setUserRole(decoded.role);
    setUserInfo({
      username: decoded.sub,
      role: decoded.role,
      user_id: decoded.user_id,
      full_name: decoded.full_name,
    });
  }

  return response;
}

export async function register(userData: {
  username: string;
  password: string;
  first_name: string;
  last_name: string;
  role: string;
  workplace_location: string;
}) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: userData,
  });
}

export async function getProfile() {
  return apiRequest('/auth/profile', {
    method: 'GET',
  });
}

export function logout() {
  clearToken();
}

// ==================== Machines Endpoints ====================

export async function listMachines(includeParts: boolean = false) {
  const query = includeParts ? '?include_parts=true' : '';
  return apiRequest(`/api/machines${query}`, {
    method: 'GET',
  });
}

export async function getMachine(machineId: string, includeParts: boolean = false) {
  const query = includeParts ? '?include_parts=true' : '';
  return apiRequest(`/api/machines/${machineId}${query}`, {
    method: 'GET',
  });
}

export async function createMachine(machineData: {
  machine_type: string;
  machine_name: string;
  machine_condition: string;
  location: string;
  installation_date: string;
}) {
  return apiRequest('/api/machines', {
    method: 'POST',
    body: machineData,
  });
}

// ==================== Maintenance Schedule Endpoints ====================

export async function listMaintenanceSchedules() {
  return apiRequest('/api/maintenance-schedules', {
    method: 'GET',
  });
}

export async function getOperatorsByWorkshop(workshop: string) {
  return apiRequest(`/api/maintenance-schedules/operators-by-workshop/${workshop}`, {
    method: 'GET',
  });
}

export async function getMachinesByWorkshop(workshop: string) {
  return apiRequest(`/api/maintenance-schedules/machines-by-workshop/${workshop}`, {
    method: 'GET',
  });
}

export async function createMaintenanceSchedule(scheduleData: {
  work_order_type: string;
  schedule: string;
  deadline: string;
  machine: string;
  supervisor: string;
  operator: string;
  description?: string;
}) {
  return apiRequest('/api/maintenance-schedules', {
    method: 'POST',
    body: scheduleData,
  });
}

export async function cancelMaintenanceSchedule(scheduleId: string, reason?: string) {
  return apiRequest(`/api/maintenance-schedules/${scheduleId}/cancel`, {
    method: 'POST',
    body: { reason },
  });
}

// ==================== Work Order Endpoints ====================

export async function listWorkOrders() {
  return apiRequest('/api/work-orders', {
    method: 'GET',
  });
}

export async function getWorkOrder(woId: string) {
  return apiRequest(`/api/work-orders/${woId}`, {
    method: 'GET',
  });
}

export async function startWorkOrder(woId: string) {
  return apiRequest(`/api/work-orders/${woId}/start`, {
    method: 'POST',
  });
}

export async function submitWorkOrder(woId: string, notes?: string, actions?: string, partsUsed?: any[]) {
  return apiRequest(`/api/work-orders/${woId}/submit`, {
    method: 'POST',
    body: { notes, actions, parts_used: partsUsed || [] },
  });
}

export async function completeWorkOrder(woId: string) {
  return apiRequest(`/api/work-orders/${woId}/complete`, {
    method: 'POST',
  });
}

// ==================== Compliance Review Endpoints ====================

export async function listComplianceReviews() {
  return apiRequest('/api/compliance-reviews', {
    method: 'GET',
  });
}

export async function createComplianceReview(reviewData: {
  work_order: string;
  reviewer: string;
  findings?: string;
  actions?: string;
  comments?: string;
}) {
  return apiRequest('/api/compliance-reviews', {
    method: 'POST',
    body: reviewData,
  });
}

export async function approveComplianceReview(
  reviewId: string,
  data?: { findings?: string; actions?: string; comments?: string }
) {
  return apiRequest(`/api/compliance-reviews/${reviewId}/approve`, {
    method: 'POST',
    body: data || {},
  });
}

export async function rejectComplianceReview(
  reviewId: string,
  data?: {
    findings?: string;
    actions?: string;
    correction_action?: string;
    comments?: string;
    reason?: string;
  }
) {
  return apiRequest(`/api/compliance-reviews/${reviewId}/reject`, {
    method: 'POST',
    body: data || {},
  });
}

// ==================== Maintenance History Endpoints ====================

export async function listMaintenanceHistory() {
  return apiRequest('/api/maintenance-history', {
    method: 'GET',
  });
}

// ==================== Inventory Endpoints ====================

export async function listInventory() {
  return apiRequest('/api/inventory', {
    method: 'GET',
  });
}

export async function createInventory(inventoryData: {
  part: string;
  location?: string;
  quantity_snapshot?: number;
  status_snapshot?: string;
  interval_snapshot?: number;
}) {
  return apiRequest('/api/inventory', {
    method: 'POST',
    body: inventoryData,
  });
}

export async function updateInventoryQuantity(partId: string, newQuantity: number) {
  return apiRequest(`/api/inventory/update-quantity/${partId}`, {
    method: 'PUT',
    body: { quantity: newQuantity },
  });
}

// ==================== JWT Decoding ====================

/**
 * Decode JWT token (base64 decode without verification)
 * Note: This is client-side only and should not be used for security decisions
 */
export function decodeToken(token: string): any {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Failed to decode token:', error);
    return null;
  }
}

// ==================== Users Endpoint ====================

export async function getAllUsers() {
  return apiRequest('/auth/users', {
    method: 'GET',
  });
}

// ==================== Notifications Endpoint ====================

export async function listNotifications(status?: string) {
  const url = status ? `/api/notifications?status=${status}` : '/api/notifications';
  return apiRequest(url, {
    method: 'GET',
  });
}

export async function getUnreadCount() {
  return apiRequest('/api/notifications/unread-count', {
    method: 'GET',
  });
}

export async function markNotificationRead(notificationId: string) {
  return apiRequest(`/api/notifications/${notificationId}/mark-read`, {
    method: 'POST',
  });
}

export async function markNotificationArchived(notificationId: string) {
  return apiRequest(`/api/notifications/${notificationId}/mark-archived`, {
    method: 'POST',
  });
}
