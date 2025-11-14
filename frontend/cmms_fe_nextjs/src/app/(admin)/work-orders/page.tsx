'use client';

import React, { useState, useEffect } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { listWorkOrders, startWorkOrder, submitWorkOrder, completeWorkOrder, getUserRole, getToken, listInventory } from '../../../lib/api';
import { useRouter } from 'next/navigation';

interface WorkOrder {
  id: string;
  work_order_code: string;
  work_order_type: string;
  work_order_status: string;
  schedule_id: string;
  machine_code: string;
  supervisor: string;
  operator: string;
  reported_issue: string;
  actions_taken: string;
  submission_notes: string;
  submitted_at: string;
  started_at: string;
  completed_at: string;
  parts_used: any[];
  created_at: string;
  updated_at: string;
}

export default function WorkOrdersPage() {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedWO, setSelectedWO] = useState<WorkOrder | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [submitNotes, setSubmitNotes] = useState('');
  const [submitActions, setSubmitActions] = useState('');
  
  // Parts related state
  const [availableParts, setAvailableParts] = useState<any[]>([]);
  const [selectedParts, setSelectedParts] = useState<{part_id: string, part_name: string, quantity: number}[]>([]);
  const [selectedPartId, setSelectedPartId] = useState('');
  const [selectedPartQuantity, setSelectedPartQuantity] = useState(1);
  
  const router = useRouter();

  useEffect(() => {
    const role = getUserRole();
    console.log('[WORK-ORDERS] Role check:', { role });
    
    // Allow fetch even if role is null (not set yet), will be handled by backend auth
    if (role && role !== 'operator' && role !== 'unassigned') {
      console.log('[WORK-ORDERS] Access denied for role:', role);
      router.push('/');
      return;
    }
    setUserRole(role);
    fetchWorkOrders();
    fetchAvailableParts(); // Fetch parts list
  }, []);

  const fetchAvailableParts = async () => {
    try {
      const response = await listInventory();
      setAvailableParts(response.data || []);
    } catch (err: any) {
      console.error('[WORK-ORDERS] Error fetching parts:', err);
    }
  };

  const addPartToList = () => {
    if (!selectedPartId) {
      alert('Please select a part');
      return;
    }
    
    const part = availableParts.find(p => p.part_id === selectedPartId);
    if (!part) return;
    
    if (part.quantity_snapshot < selectedPartQuantity) {
      alert(`Not enough quantity available. Available: ${part.quantity_snapshot}`);
      return;
    }
    
    // Add to selected parts
    const newPart = {
      part_id: selectedPartId,
      part_name: part.part_name || 'Unknown Part',
      quantity: selectedPartQuantity
    };
    
    setSelectedParts([...selectedParts, newPart]);
    setSelectedPartId('');
    setSelectedPartQuantity(1);
  };

  const removePartFromList = (partId: string) => {
    setSelectedParts(selectedParts.filter(p => p.part_id !== partId));
  };

  const fetchWorkOrders = async () => {
    try {
      setLoading(true);
      setError('');
      const token = getToken ? getToken() : null;
      console.log('[WORK-ORDERS] Fetching work orders...', { token: token ? 'SET' : 'NOT SET', tokenLength: token?.length });
      const response = await listWorkOrders();
      console.log('[WORK-ORDERS] Success:', response);
      setWorkOrders(response.data || []);
    } catch (err: any) {
      console.error('[WORK-ORDERS] Error:', err);
      // Handle 403 Forbidden (permission denied)
      if (err.status === 403) {
        setError('You do not have permission to view work orders. Only operators and unassigned users can access work orders.');
      } else if (err.status === 401) {
        setError('Your session has expired. Please log in again.');
      } else {
        setError(err.message || 'Failed to load work orders');
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Issued':
        return 'bg-blue-100 text-blue-800';
      case 'In Progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'Pending Review':
        return 'bg-purple-100 text-purple-800';
      case 'Completed':
        return 'bg-green-100 text-green-800';
      case 'Rework Required':
        return 'bg-orange-100 text-orange-800';
      case 'Cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleStartWO = async (woCode: string) => {
    try {
      setActionLoading(true);
      const wo = workOrders.find(w => w.work_order_code === woCode);
      if (!wo) return;
      
      // Use id if available, otherwise fall back to code
      const identifier = wo.id || wo.work_order_code;
      const response = await startWorkOrder(identifier);
      setWorkOrders(workOrders.map(w => w.work_order_code === woCode ? {...w, work_order_status: 'In Progress', started_at: new Date().toISOString()} : w));
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to start work order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitWO = async () => {
    if (!selectedWO) return;
    try {
      setActionLoading(true);
      const identifier = selectedWO.id || selectedWO.work_order_code;
      await submitWorkOrder(identifier, submitNotes, submitActions, selectedParts);
      setWorkOrders(workOrders.map(w => 
        w.work_order_code === selectedWO.work_order_code 
          ? {...w, work_order_status: 'Pending Review', submission_notes: submitNotes, actions_taken: submitActions, submitted_at: new Date().toISOString(), parts_used: selectedParts}
          : w
      ));
      setShowModal(false);
      setSubmitNotes('');
      setSubmitActions('');
      setSelectedParts([]);
      setSelectedPartId('');
      setSelectedPartQuantity(1);
      setSelectedWO(null);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to submit work order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteWO = async (woCode: string) => {
    try {
      setActionLoading(true);
      const wo = workOrders.find(w => w.work_order_code === woCode);
      if (!wo) return;
      const identifier = wo.id || wo.work_order_code;
      await completeWorkOrder(identifier);
      setWorkOrders(workOrders.map(w => 
        w.work_order_code === woCode 
          ? {...w, work_order_status: 'Completed', completed_at: new Date().toISOString()}
          : w
      ));
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to complete work order');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <>
      <PageBreadCrumb pageTitle="Work Orders" />
      <div className="grid grid-cols-1 gap-6">
        <ComponentCard title="Assigned Work Orders">
          {error && (
            <div className={`mb-4 p-4 border rounded ${
              error.includes('permission') || error.includes('Permission')
                ? 'bg-yellow-50 border-yellow-300 text-yellow-800'
                : 'bg-red-100 border-red-400 text-red-700'
            }`}>
              {error}
            </div>
          )}
          
          {loading ? (
            <div className="flex justify-center items-center py-8">
              <span>Loading work orders...</span>
            </div>
          ) : workOrders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No work orders assigned
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">WO Code</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Machine</th>
                    <th className="px-4 py-3 font-semibold">Issue</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Started</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workOrders.map((wo, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <td className="px-4 py-3 font-semibold text-brand-600">{wo.work_order_code}</td>
                      <td className="px-4 py-3">{wo.work_order_type}</td>
                      <td className="px-4 py-3">{wo.machine_code}</td>
                      <td className="px-4 py-3 text-xs">{wo.reported_issue?.substring(0, 30)}...</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(wo.work_order_status)}`}>
                          {wo.work_order_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {wo.started_at ? new Date(wo.started_at).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          {wo.work_order_status === 'Issued' && (
                            <button
                              onClick={() => handleStartWO(wo.work_order_code)}
                              disabled={actionLoading}
                              className="px-2 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 disabled:opacity-50"
                            >
                              Start
                            </button>
                          )}
                          {wo.work_order_status === 'In Progress' && (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedWO(wo);
                                  setShowModal(true);
                                }}
                                disabled={actionLoading}
                                className="px-2 py-1 bg-purple-500 text-white text-xs rounded hover:bg-purple-600 disabled:opacity-50"
                              >
                                Submit
                              </button>
                              <button
                                onClick={() => handleCompleteWO(wo.work_order_code)}
                                disabled={actionLoading}
                                className="px-2 py-1 bg-green-500 text-white text-xs rounded hover:bg-green-600 disabled:opacity-50"
                              >
                                Complete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ComponentCard>
      </div>

      {/* Submit Modal */}
      {showModal && selectedWO && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Submit Work Order</h3>
              <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
              WO Code: <span className="font-semibold">{selectedWO.work_order_code}</span>
            </p>
            
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {/* Parts Used Section */}
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Parts Used/Replaced</label>
                
                {/* Add Parts Form */}
                <div className="border border-gray-300 dark:border-gray-700 rounded p-3 mb-2 space-y-2">
                  <div>
                    <select
                      value={selectedPartId}
                      onChange={(e) => setSelectedPartId(e.target.value)}
                      className="w-full border border-gray-300 dark:border-gray-700 rounded px-2 py-1 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    >
                      <option value="">-- Select Part --</option>
                      {availableParts.map((part) => (
                        <option key={part.part_id} value={part.part_id}>
                          {part.part_name} (Qty: {part.quantity_snapshot})
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      value={selectedPartQuantity}
                      onChange={(e) => setSelectedPartQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="flex-1 border border-gray-300 dark:border-gray-700 rounded px-2 py-1 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                      placeholder="Qty"
                    />
                    <button
                      onClick={addPartToList}
                      className="px-3 py-1 bg-brand-600 text-white text-sm rounded hover:bg-brand-700"
                    >
                      Add
                    </button>
                  </div>
                </div>
                
                {/* Selected Parts List */}
                {selectedParts.length > 0 && (
                  <div className="bg-gray-50 dark:bg-gray-800 rounded p-2 space-y-1">
                    {selectedParts.map((part, idx) => (
                      <div key={idx} className="flex justify-between items-center text-sm p-2 bg-white dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600">
                        <span className="text-gray-900 dark:text-gray-100">
                          {part.part_name} x{part.quantity}
                        </span>
                        <button
                          onClick={() => removePartFromList(part.part_id)}
                          className="text-red-600 hover:text-red-800 text-xs"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Actions Taken</label>
                <textarea
                  value={submitActions}
                  onChange={(e) => setSubmitActions(e.target.value)}
                  placeholder="Describe what actions were taken..."
                    className="w-full border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  rows={3}
                />
              </div>
              
              <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Submission Notes</label>
                <textarea
                  value={submitNotes}
                  onChange={(e) => setSubmitNotes(e.target.value)}
                  placeholder="Any additional notes..."
                    className="w-full border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  rows={2}
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowModal(false);
                  setSubmitNotes('');
                  setSubmitActions('');
                  setSelectedParts([]);
                  setSelectedPartId('');
                  setSelectedPartQuantity(1);
                }}
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitWO}
                disabled={actionLoading || !submitActions.trim()}
                className="flex-1 px-4 py-2 bg-brand-600 text-white rounded text-sm hover:bg-brand-700 disabled:opacity-50"
              >
                {actionLoading ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
