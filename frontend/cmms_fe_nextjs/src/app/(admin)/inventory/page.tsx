'use client';

import React, { useState, useEffect } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { listInventory, getUserRole, updateInventoryQuantity } from '../../../lib/api';
import { useRouter } from 'next/navigation';

interface InventoryItem {
  part_id: string;
  machine_code: string;
  part_code: string;
  part_name: string;
  interval_snapshot: number;
  location: string;
  quantity_snapshot: number;
  status_snapshot: string;
  noted_at: string;
  created_at: string;
  updated_at: string;
}

export default function InventoryPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [filterLocation, setFilterLocation] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editQuantity, setEditQuantity] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Force re-render for condition
  const router = useRouter();

  // Refresh component every second to update condition display (local calculation only)
  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshTrigger(prev => prev + 1);
    }, 1000); // Update UI display setiap 1 detik untuk condition yang real-time
    return () => clearInterval(interval);
  }, []);

  // Initial load - fetch inventory data only once on mount
  useEffect(() => {
    const role = getUserRole();
    if (!role) {
      router.push('/signin');
      return;
    }
    setUserRole(role);
    fetchInventory(); // Fetch saat page pertama kali dibuka
  }, []);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await listInventory();
      setInventory(response.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'New':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'Used':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'Worn Out':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'Broken':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-100';
    }
  };

  // Get condition color based on hours - SAMA SEPERTI LIST MACHINES
  const getConditionByHours = (hoursUsed: number): string => {
    if (hoursUsed <= 100) return 'New';
    if (hoursUsed <= 400) return 'Used';
    if (hoursUsed <= 500) return 'Worn Out';
    return 'Broken';
  };

  // Calculate hours for condition (simplified - menggunakan interval sebagai acuan)
  const getHoursFromInterval = (interval: number): number => {
    // Untuk demo, buat hours meningkat perlahan dari interval
    // Anggap counter mulai dari interval/2 dan terus bertambah
    const now = Date.now();
    const sessionStart = parseInt(localStorage.getItem('sessionStart') || String(now));
    const elapsedMs = now - sessionStart;
    const elapsedHours = Math.floor(elapsedMs / 600000); // 600000ms = 1 accelerated hour
    return Math.floor(interval / 2) + elapsedHours;
  };

  const handleEditClick = (item: InventoryItem) => {
    setSelectedItem(item);
    setEditQuantity(item.quantity_snapshot.toString());
    setShowEditModal(true);
  };

  const handleSaveQuantity = async () => {
    const newQty = parseInt(editQuantity);
    if (isNaN(newQty) || newQty < 0) {
      alert('Please enter a valid quantity');
      return;
    }
    
    try {
      // Call backend API to update quantity
      const response = await updateInventoryQuantity(selectedItem!.part_id, newQty);
      
      if (response.data) {
        // Backend sudah return updated data, gunakan langsung
        const updatedItem = response.data;
        
        // Update local state dengan data yang sudah confirmed dari backend
        setInventory(prev => prev.map(item => 
          item.part_id === updatedItem.part_id 
            ? {
                ...item,
                quantity_snapshot: updatedItem.quantity_snapshot,
                noted_at: updatedItem.noted_at,
                updated_at: updatedItem.updated_at
              }
            : item
        ));
        
        alert(`Quantity updated to ${newQty}`);
        setShowEditModal(false);
        setEditQuantity('');
        setSelectedItem(null);
      }
    } catch (err: any) {
      alert(`Error: ${err.message || 'Failed to update quantity'}`);
    }
  };

  const getQuantityWarning = (quantity: number) => {
    if (quantity === 0) return 'text-red-600 font-semibold';
    if (quantity <= 2) return 'text-orange-600 font-semibold';
    return '';
  };

  const filteredInventory = inventory.filter((item) => {
    if (filterLocation && item.location !== filterLocation) return false;
    if (filterStatus && item.status_snapshot !== filterStatus) return false;
    return true;
  });

  const locations = [...new Set(inventory.map((i) => i.location))];
  const statuses = [...new Set(inventory.map((i) => i.status_snapshot))];

  const stats = {
    total: filteredInventory.length,
    outOfStock: filteredInventory.filter((i) => i.quantity_snapshot === 0).length,
    lowStock: filteredInventory.filter((i) => i.quantity_snapshot > 0 && i.quantity_snapshot <= 2).length,
    broken: filteredInventory.filter((i) => i.status_snapshot === 'Broken').length,
  };

  return (
    <>
      <PageBreadCrumb pageTitle="Inventory" />
      <div className="grid grid-cols-1 gap-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <ComponentCard title="">
            <div className="p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Items</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
            </div>
          </ComponentCard>
          <ComponentCard title="">
            <div className="p-4">
              <p className="text-sm text-red-600 dark:text-red-400 mb-1">Out of Stock</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.outOfStock}</p>
            </div>
          </ComponentCard>
          <ComponentCard title="">
            <div className="p-4">
              <p className="text-sm text-orange-600 dark:text-orange-400 mb-1">Low Stock</p>
              <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{stats.lowStock}</p>
            </div>
          </ComponentCard>
          <ComponentCard title="">
            <div className="p-4">
              <p className="text-sm text-red-600 dark:text-red-400 mb-1">Broken</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.broken}</p>
            </div>
          </ComponentCard>
        </div>

        {/* Filters and Table */}
        <ComponentCard title="Inventory Items">
          {error && (
            <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 dark:bg-red-900 dark:border-red-700 dark:text-red-200 rounded">
              {error}
            </div>
          )}

          {/* Workplace Info */}
          <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900 border border-blue-200 dark:border-blue-700 rounded text-sm text-blue-800 dark:text-blue-200">
            ℹ️ Showing inventory items from your assigned workshop only
          </div>

          {/* Filters */}
          <div className="mb-4 flex gap-4 flex-wrap">
            <div>
              <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Location</label>
              <select
                value={filterLocation}
                onChange={(e) => setFilterLocation(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
              >
                <option value="">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
              >
                <option value="">All Status</option>
                {statuses.map((stat) => (
                  <option key={stat} value={stat}>
                    {stat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => {
                  setFilterLocation('');
                  setFilterStatus('');
                }}
                className="px-3 py-2 bg-gray-300 dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded text-sm hover:bg-gray-400 dark:hover:bg-gray-600"
              >
                Reset Filters
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-8">
              <span className="text-gray-600 dark:text-gray-400">Loading inventory...</span>
            </div>
          ) : filteredInventory.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              No inventory items found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Machine Code</th>
                    <th className="px-4 py-3 font-semibold">Part Name</th>
                    <th className="px-4 py-3 font-semibold">Part Code</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Quantity</th>
                    <th className="px-4 py-3 font-semibold">Interval (hrs)</th>
                    <th className="px-4 py-3 font-semibold">Last Updated</th>
                    {userRole === 'supervisor' && <th className="px-4 py-3 font-semibold">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((item, idx) => {
                    const hoursUsed = getHoursFromInterval(item.interval_snapshot);
                    const dynamicCondition = getConditionByHours(hoursUsed);
                    
                    return (
                      <tr
                        key={idx}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        <td className="px-4 py-3 font-semibold text-brand-600">{item.machine_code}</td>
                        <td className="px-4 py-3">{item.part_name}</td>
                        <td className="px-4 py-3 text-xs bg-gray-100 px-2 py-1 rounded w-fit">
                          {item.part_code}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(dynamicCondition)}`}>
                            {dynamicCondition}
                          </span>
                        </td>
                        <td className="px-4 py-3">{item.location}</td>
                        <td className={`px-4 py-3 ${getQuantityWarning(item.quantity_snapshot)}`}>
                          {item.quantity_snapshot === 0 && (
                            <span className="text-red-600">● </span>
                          )}
                          {item.quantity_snapshot}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {item.interval_snapshot || '-'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {new Date(item.noted_at).toLocaleDateString()}
                        </td>
                        {userRole === 'supervisor' && (
                          <td className="px-4 py-3 text-xs">
                            <button
                              onClick={() => handleEditClick(item)}
                              className="px-2 py-1 bg-brand-600 text-white rounded hover:bg-brand-700 text-xs font-semibold"
                            >
                              Edit Qty
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ComponentCard>
      </div>

      {/* Edit Quantity Modal - Only for Supervisor */}
      {showEditModal && selectedItem && userRole === 'supervisor' && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowEditModal(false)}>
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-900">Edit Quantity</h3>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-1">Part</p>
                <p className="font-semibold text-gray-900">{selectedItem.part_name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Part Code</p>
                <p className="font-semibold text-gray-900">{selectedItem.part_code}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Machine</p>
                <p className="font-semibold text-gray-900">{selectedItem.machine_code}</p>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900">New Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={editQuantity}
                  onChange={(e) => setEditQuantity(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-gray-900 focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex gap-3 justify-end pt-4">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 bg-gray-300 text-gray-900 rounded font-semibold hover:bg-gray-400"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveQuantity}
                  className="px-4 py-2 bg-brand-600 text-white rounded font-semibold hover:bg-brand-700"
                >
                  Save Quantity
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
