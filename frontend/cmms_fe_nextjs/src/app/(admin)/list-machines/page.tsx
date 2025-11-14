'use client';

import React, { useState, useEffect } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { listMachines, getUserRole, getProfile } from '../../../lib/api'
import { useRouter } from 'next/navigation';

interface Part {
  id: string;
  parts_name: string;
  parts_code: string;
  parts_interval_hours?: number;
  parts_condition: string;
  parts_quantity: number;
  parts_last_maintenance_date?: string;
}

interface Machine {
  id?: string;
  machine_type: string;
  machine_name: string;
  machine_code: string;
  machine_condition: string;
  location: string;
  installation_date: string;
  created_at?: string;
  parts?: Part[];
  total_parts?: number;
}

export default function ListMachinesPage() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Force re-render for hours
  const router = useRouter();

  // Refresh component every second to update hours counter (local calculation only)
  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshTrigger(prev => prev + 1);
    }, 1000); // Update UI display setiap 1 detik untuk hours yang real-time
    return () => clearInterval(interval);
  }, []);

  // Initial load - fetch machines data only once on mount
  useEffect(() => {
    const role = getUserRole();
    if (!role) {
      router.push('/signin');
      return;
    }
    setUserRole(role);
    fetchMachines(); // Fetch saat page pertama kali dibuka
  }, []);

  // Hide header when modal is open
  useEffect(() => {
    if (showModal) {
      const header = document.querySelector('header') as HTMLElement;
      const sidebar = document.querySelector('[role="complementary"]') as HTMLElement;
      if (header) header.style.display = 'none';
      if (sidebar) sidebar.style.display = 'none';
      document.body.style.overflow = 'hidden';
    } else {
      const header = document.querySelector('header') as HTMLElement;
      const sidebar = document.querySelector('[role="complementary"]') as HTMLElement;
      if (header) header.style.display = '';
      if (sidebar) sidebar.style.display = '';
      document.body.style.overflow = '';
    }
    return () => {
      const header = document.querySelector('header') as HTMLElement;
      const sidebar = document.querySelector('[role="complementary"]') as HTMLElement;
      if (header) header.style.display = '';
      if (sidebar) sidebar.style.display = '';
      document.body.style.overflow = '';
    };
  }, [showModal]);

  const fetchMachines = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await listMachines(true); // include_parts=true
      setMachines(response.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load machines');
    } finally {
      setLoading(false);
    }
  };

  const handleMachineClick = (machine: Machine) => {
    setSelectedMachine(machine);
    setShowModal(true);
  };

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case 'Operational':
        return 'bg-green-100 text-green-800';
      case 'Needs Maintenance':
        return 'bg-yellow-100 text-yellow-800';
      case 'Out of Service':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Get condition color based on hours
  const getConditionByHours = (hoursUsed: number): string => {
    if (hoursUsed <= 100) return 'New';
    if (hoursUsed <= 400) return 'Used';
    if (hoursUsed <= 500) return 'Worn Out';
    return 'Broken';
  };

  const getPartConditionColor = (condition: string) => {
    switch (condition) {
      case 'New':
        return 'text-green-600';
      case 'Used':
        return 'text-blue-600';
      case 'Worn Out':
        return 'text-yellow-600';
      case 'Broken':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  // Calculate max interval hours for chart scaling
  const getMaxIntervalHours = (parts: Part[] | undefined) => {
    if (!parts || parts.length === 0) return 100;
    const max = Math.max(...parts.map(p => p.parts_interval_hours || 0));
    return max || 100;
  };

  // Calculate hours used since last maintenance
  // ACCELERATED: 3 hours = 500 hours (for testing/demo)
  const getHoursUsed = (lastMaintenanceDate: string | undefined): number => {
    if (!lastMaintenanceDate) return 0;
    const lastDate = new Date(lastMaintenanceDate);
    const now = new Date();
    const diffMs = now.getTime() - lastDate.getTime();
    // Convert to "accelerated hours": divide by 600000 instead of 3600000
    // This makes 3 hours real time = 500 hours accelerated
    // Formula: 500 hours / (3 * 60 * 60 * 1000) ms = 1 hour / 600000 ms
    const acceleratedHours = Math.floor(diffMs / 600000);
    return acceleratedHours;
  };

  // Get hours remaining until maintenance needed
  const getHoursRemaining = (hoursUsed: number, intervalHours: number | undefined): number => {
    if (!intervalHours) return 0;
    return Math.max(0, intervalHours - hoursUsed);
  };

  return (
    <>
      <PageBreadCrumb pageTitle="List Machines" />
      <div className="grid grid-cols-1 gap-6">
        <ComponentCard title="Machines Overview">
          {error && (
            <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
              {error}
            </div>
          )}
          
          {loading ? (
            <div className="flex justify-center items-center py-12">
              <span className="text-gray-600">Loading machines...</span>
            </div>
          ) : machines.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No machines found in your workshop
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {machines.map((machine) => (
                <div
                  key={machine.id}
                  onClick={() => handleMachineClick(machine)}
                  className="p-4 border border-gray-200 /*dark:border-gray-800*/ rounded-lg hover:shadow-lg transition-shadow cursor-pointer bg-white /*dark:bg-gray-900*/"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg text-gray-900 /*dark:text-white*/">{machine.machine_name}</h3>
                      <p className="text-sm text-gray-600">{machine.machine_code}</p>
                    </div>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getConditionColor(machine.machine_condition)}`}>
                      {machine.machine_condition}
                    </span>
                  </div>

                  <div className="space-y-2 mb-4 border-t border-gray-200 /*dark:border-gray-800*/ pt-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Type:</span>
                      <span className="font-medium text-gray-900 /*dark:text-white*/">{machine.machine_type}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Location:</span>
                      <span className="font-medium text-gray-900 /*dark:text-white*/">{machine.location}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Parts:</span>
                      <span className="inline-block bg-brand-100 text-brand-700 px-2 py-1 rounded text-xs font-semibold">
                        {machine.total_parts || 0}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-gray-500">
                    Installed: {new Date(machine.installation_date).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ComponentCard>
      </div>

      {/* Machine Detail Modal - Fullscreen */}
      {showModal && selectedMachine && (
        <div className="fixed inset-0 bg-white /*dark:bg-gray-900*/ z-[9999] overflow-y-auto" onClick={() => setShowModal(false)}>
          <div className="w-full h-full" onClick={(e) => e.stopPropagation()}>
            {/* Close button - top right */}
            <div className="sticky top-0 bg-white /*dark:bg-gray-900*/ border-b border-gray-200 /*dark:border-gray-800*/ p-4 flex justify-between items-center z-[10000] shadow-sm">
              <h2 className="text-2xl font-bold text-gray-900 /*dark:text-white*/">{selectedMachine.machine_name}</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-500 hover:text-gray-700 text-3xl font-bold w-10 h-10 flex items-center justify-center hover:bg-gray-100 /*dark:hover*/:bg-gray-800 rounded transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-w-4xl mx-auto space-y-6">
              {/* Machine Info Section */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Machine Code</p>
                  <p className="font-semibold text-gray-900 /*dark:text-white*/">{selectedMachine.machine_code}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Type</p>
                  <p className="font-semibold text-gray-900 /*dark:text-white*/">{selectedMachine.machine_type}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Location</p>
                  <p className="font-semibold text-gray-900 /*dark:text-white*/">{selectedMachine.location}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Condition</p>
                  <span className={`inline-block px-3 py-1 text-xs font-semibold rounded-full ${getConditionColor(selectedMachine.machine_condition)}`}>
                    {selectedMachine.machine_condition}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Installation Date</p>
                  <p className="font-semibold text-gray-900 /*dark:text-white*/">
                    {new Date(selectedMachine.installation_date).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Parts Section */}
              {selectedMachine.parts && selectedMachine.parts.length > 0 ? (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 /*dark:text-white*/ mb-4">Parts & Maintenance Intervals</h3>
                  
                  <div className="space-y-4">
                    {selectedMachine.parts.map((part) => {
                      const maxHours = getMaxIntervalHours(selectedMachine.parts);
                      const percentage = part.parts_interval_hours ? (part.parts_interval_hours / maxHours) * 100 : 0;
                      
                      return (
                        <div key={part.id} className="border border-gray-200 /*dark:border-gray-800*/ rounded p-4">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h4 className="font-semibold text-gray-900 /*dark:text-white*/">{part.parts_name}</h4>
                              <p className="text-sm text-gray-600">Code: {part.parts_code}</p>
                            </div>
                            <span className={`text-sm font-semibold px-2 py-1 rounded inline-block ${
                              (() => {
                                const hoursUsed = getHoursUsed(part.parts_last_maintenance_date);
                                const dynamicCondition = getConditionByHours(hoursUsed);
                                if (dynamicCondition === 'New') return 'bg-green-100 text-green-700';
                                if (dynamicCondition === 'Used') return 'bg-blue-100 text-blue-700';
                                if (dynamicCondition === 'Worn Out') return 'bg-yellow-100 text-yellow-700';
                                return 'bg-red-100 text-red-700';
                              })()
                            }`}>
                              {(() => {
                                const hoursUsed = getHoursUsed(part.parts_last_maintenance_date);
                                return getConditionByHours(hoursUsed);
                              })()}
                            </span>
                          </div>

                          {/* Interval Hours Bar Chart with Counting */}
                          {part.parts_interval_hours && (
                            <div className="mb-3">
                              {(() => {
                                const hoursUsed = getHoursUsed(part.parts_last_maintenance_date);
                                const hoursRemaining = getHoursRemaining(hoursUsed, part.parts_interval_hours);
                                const usedPercentage = (hoursUsed / part.parts_interval_hours) * 100;
                                const isOverdue = hoursUsed > part.parts_interval_hours;
                                
                                return (
                                  <>
                                    <div className="flex items-center justify-between mb-2">
                                      <div>
                                        <span className="text-xs text-gray-600">Maintenance Interval</span>
                                        <div className="flex items-baseline gap-2 mt-1">
                                          <span className={`text-lg font-bold ${isOverdue ? 'text-red-600' : 'text-brand-600'}`}>
                                            {hoursUsed}
                                          </span>
                                          <span className="text-sm text-gray-500">/ {part.parts_interval_hours} hrs</span>
                                        </div>
                                      </div>
                                      {isOverdue ? (
                                        <div className="text-right">
                                          <span className="inline-block bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-semibold">
                                            ⚠️ OVERDUE
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="text-right">
                                          <span className="text-sm font-semibold text-green-600">{hoursRemaining} hrs left</span>
                                        </div>
                                      )}
                                    </div>
                                    
                                    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all ${isOverdue ? 'bg-red-500' : 'bg-gradient-to-r from-brand-500 to-brand-600'}`}
                                        style={{ width: `${Math.min(usedPercentage, 100)}%` }}
                                      />
                                    </div>
                                    
                                    <div className="mt-2 text-xs text-gray-500">
                                      {part.parts_last_maintenance_date ? (
                                        <p>Last maintained: {new Date(part.parts_last_maintenance_date).toLocaleDateString()}</p>
                                      ) : (
                                        <p>No maintenance record</p>
                                      )}
                                    </div>
                                  </>
                                );
                              })()}
                            </div>
                          )}

                          <div className="flex justify-between text-xs text-gray-600">
                            <span>Qty: {part.parts_quantity}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No parts recorded for this machine
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
