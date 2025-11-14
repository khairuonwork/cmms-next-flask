'use client';

import React, { useState, useEffect } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { 
  listMaintenanceSchedules, 
  createMaintenanceSchedule, 
  cancelMaintenanceSchedule,
  listMachines,
  getProfile,
  getUserRole,
  getOperatorsByWorkshop,
  getMachinesByWorkshop,
} from '../../../lib/api';
import { useRouter } from 'next/navigation';

interface Schedule {
  work_order_code: string;
  work_order_type: string;
  work_order_status: string;
  schedule: string;
  deadline: string;
  machine_code: string;
  machine_name: string;
  machine_location: string;
  supervisor: string;
  operator: string;
  description: string;
  created_at: string;
}

interface Machine {
  id: string;
  machine_code: string;
  machine_name: string;
}

interface Operator {
  id: string;
  full_name: string;
  username: string;
}

const WORKORDER_TYPES = ['Preventive', 'Corrective', 'Inspection', 'Calibration', 'Repair', 'Maintenance'];

export default function MaintenanceSchedulingPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedDeadline, setSelectedDeadline] = useState<Date | null>(null);
  const [calendarMode, setCalendarMode] = useState<'schedule' | 'deadline'>('schedule'); // 'schedule' or 'deadline'
  
  // Form states
  const [formData, setFormData] = useState({
    work_order_type: 'Preventive',
    schedule: '',
    deadline: '',
    machine: '',
    supervisor: '',
    operator: '',
    description: '',
  });

  const router = useRouter();

  useEffect(() => {
    const role = getUserRole();
    if (role !== 'supervisor') {
      router.push('/');
      return;
    }
    setUserRole(role);
    initializeData();
  }, []);

  const initializeData = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Get supervisor ID from localStorage first (set during login)
      const userInfo = JSON.parse(localStorage.getItem('user_info') || '{}');
      const supervisorIdFromStorage = userInfo?.user_id;
      
      const profileRes = await getProfile();
      const userId = profileRes.user?.id || supervisorIdFromStorage;
      
      // Set currentUser
      setCurrentUser(profileRes.user);
      
      // Set supervisor ID in formData - use whichever is available
      if (userId) {
        setFormData(prev => ({ 
          ...prev, 
          supervisor: userId 
        }));
      } else if (supervisorIdFromStorage) {
        setFormData(prev => ({ 
          ...prev, 
          supervisor: supervisorIdFromStorage 
        }));
      }

      // Load schedules
      const schedulesRes = await listMaintenanceSchedules();
      setSchedules(schedulesRes.data || []);

      // Load operators and machines by workshop
      const workshop = profileRes.user?.workplace_location;
      if (workshop) {
        const [operatorsRes, machinesRes] = await Promise.all([
          getOperatorsByWorkshop(workshop),
          getMachinesByWorkshop(workshop),
        ]);
        setOperators(operatorsRes.data || []);
        setMachines(machinesRes.data || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleDateSelect = (date: string | Date) => {
    let dateObj: Date;
    let dateStr: string;

    if (typeof date === 'string') {
      // If it's a string in YYYY-MM-DD format, parse it as local date
      const [year, month, day] = date.split('-').map(Number);
      dateObj = new Date(year, month - 1, day);
      dateStr = date;
    } else {
      // If it's a Date object, convert to local YYYY-MM-DD format
      dateObj = date;
      const year = dateObj.getFullYear();
      const month = String(dateObj.getMonth() + 1).padStart(2, '0');
      const day = String(dateObj.getDate()).padStart(2, '0');
      dateStr = `${year}-${month}-${day}`;
    }

    if (calendarMode === 'schedule') {
      setSelectedDate(dateObj);
      setFormData(prev => ({
        ...prev,
        schedule: dateStr,
      }));
    } else {
      setSelectedDeadline(dateObj);
      setFormData(prev => ({
        ...prev,
        deadline: dateStr,
      }));
    }
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.machine || !formData.schedule || !formData.deadline || !formData.operator) {
      setError('Please fill all required fields');
      return;
    }

    // Get supervisor ID - try multiple sources
    let supervisorId = formData.supervisor?.trim();
    
    if (!supervisorId && currentUser?.id) {
      supervisorId = currentUser.id;
    }
    
    if (!supervisorId) {
      // Last resort - try localStorage
      const userInfo = JSON.parse(localStorage.getItem('user_info') || '{}');
      supervisorId = userInfo?.user_id;
    }
    
    if (!supervisorId) {
      setError('Supervisor information not found. Please login again.');
      return;
    }

    try {
      setFormLoading(true);
      setError('');

      const payload = {
        work_order_type: formData.work_order_type,
        schedule: new Date(formData.schedule).toISOString(),
        deadline: new Date(formData.deadline).toISOString(),
        machine: formData.machine,
        supervisor: supervisorId,
        operator: formData.operator,
        description: formData.description,
      };

      await createMaintenanceSchedule(payload);
      
      // Refresh schedules
      const schedulesRes = await listMaintenanceSchedules();
      setSchedules(schedulesRes.data || []);
      
      // Reset form
      setFormData({
        work_order_type: 'Preventive',
        schedule: '',
        deadline: '',
        machine: '',
        supervisor: currentUser?.id || '',
        operator: '',
        description: '',
      });
      setSelectedDate(null);
      setShowForm(false);
    } catch (err: any) {
      setError(err.message || 'Failed to create schedule');
    } finally {
      setFormLoading(false);
    }
  };

  const handleCancel = async (scheduleId: string) => {
    try {
      setFormLoading(true);
      await cancelMaintenanceSchedule(scheduleId, 'Cancelled by supervisor');
      
      const schedulesRes = await listMaintenanceSchedules();
      setSchedules(schedulesRes.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to cancel schedule');
    } finally {
      setFormLoading(false);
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
      case 'Cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Generate calendar view (simple month view)
  const generateCalendarDays = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    const days = [];
    
    // Empty cells for days before month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Days of month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    
    return days;
  };

  const calendarDays = generateCalendarDays();
  const upcomingSchedules = schedules.filter(s => s.work_order_status !== 'Cancelled').slice(0, 5);
  const monthName = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  return (
    <>
      <PageBreadCrumb pageTitle="Maintenance Scheduling" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Section */}
        <div className="lg:col-span-1">
          <ComponentCard title={`Calendar - ${monthName}`}>
            <div className="p-4">
              {/* Calendar Mode Selector */}
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setCalendarMode('schedule')}
                  className={`flex-1 px-3 py-2 rounded text-sm font-semibold transition ${
                    calendarMode === 'schedule'
                      ? 'bg-brand-600 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-gray-600'
                  }`}
                >
                  📅 Schedule Date
                </button>
                <button
                  onClick={() => setCalendarMode('deadline')}
                  className={`flex-1 px-3 py-2 rounded text-sm font-semibold transition ${
                    calendarMode === 'deadline'
                      ? 'bg-brand-600 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-gray-600'
                  }`}
                >
                  ⏰ Deadline
                </button>
              </div>

              {/* Calendar Grid */}
              <div className="mb-6">
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="text-center text-xs font-semibold text-gray-600 dark:text-gray-400 py-1">
                      {day}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((date, idx) => {
                    // Format date as YYYY-MM-DD for consistent handling
                    const dateStr = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
                    const isSelected = calendarMode === 'schedule' 
                      ? selectedDate && date?.toDateString() === selectedDate.toDateString()
                      : selectedDeadline && date?.toDateString() === selectedDeadline.toDateString();
                    
                    return (
                      <button
                        key={idx}
                        onClick={() => date && handleDateSelect(dateStr)}
                        className={`p-2 text-xs rounded text-center transition ${
                          !date
                            ? 'bg-transparent'
                            : isSelected
                            ? 'bg-brand-600 text-white font-semibold'
                            : date.toDateString() === new Date().toDateString()
                            ? 'bg-brand-100 text-brand-900 font-semibold dark:bg-brand-900 dark:text-brand-100'
                            : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200'
                        }`}
                        disabled={!date}
                      >
                        {date?.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>
              
              {/* Selected Date Display */}
              {calendarMode === 'schedule' && selectedDate && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900 border border-blue-200 dark:border-blue-700 rounded mb-4">
                  <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                    📅 Schedule: {selectedDate.toLocaleDateString('id-ID', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </div>
              )}

              {calendarMode === 'deadline' && selectedDeadline && (
                <div className="p-3 bg-orange-50 dark:bg-orange-900 border border-orange-200 dark:border-orange-700 rounded mb-4">
                  <p className="text-sm font-semibold text-orange-900 dark:text-orange-100">
                    ⏰ Deadline: {selectedDeadline.toLocaleDateString('id-ID', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </div>
              )}

              {/* Status Info */}
              {!selectedDate && !selectedDeadline && (
                <div className="p-3 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded mb-4 text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {calendarMode === 'schedule' ? 'Select Schedule Date' : 'Select Deadline'}
                  </p>
                </div>
              )}

              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 dark:hover:bg-brand-700 text-sm font-semibold transition"
              >
                {showForm ? 'Hide Form' : 'Create Schedule'}
              </button>
            </div>
          </ComponentCard>
        </div>

        {/* Form and Schedules Section */}
        <div className="lg:col-span-2 space-y-6">
          {/* Create Form */}
          {showForm && (
            <ComponentCard title="Create New Schedule">
              {error && (
                <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmitForm} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Work Order Type *</label>
                    <select
                      name="work_order_type"
                      value={formData.work_order_type}
                      onChange={handleFormChange}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    >
                      {WORKORDER_TYPES.map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Machine *</label>
                    <select
                      name="machine"
                      value={formData.machine}
                      onChange={handleFormChange}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    >
                      <option value="">Select Machine</option>
                      {machines.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.machine_code} - {m.machine_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Schedule Date *</label>
                    <div className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100">
                      {formData.schedule ? new Date(formData.schedule).toLocaleDateString('id-ID', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : 'Select from calendar →'}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Deadline *</label>
                    <div className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100">
                      {formData.deadline ? new Date(formData.deadline).toLocaleDateString('id-ID', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : 'Select from calendar →'}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Assigned Operator *</label>
                  <select
                    name="operator"
                    value={formData.operator}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                  >
                    <option value="">Select Operator</option>
                    {operators.map(op => (
                      <option key={op.id} value={op.id}>
                        {op.full_name} ({op.username})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleFormChange}
                    placeholder="Additional details..."
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="flex-1 px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 disabled:opacity-50 text-sm font-semibold"
                  >
                    {formLoading ? 'Creating...' : 'Create Schedule'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </ComponentCard>
          )}

          {/* Upcoming Schedules */}
          <ComponentCard title="Upcoming Schedules">
            {loading ? (
              <div className="text-center py-8">Loading schedules...</div>
            ) : upcomingSchedules.length === 0 ? (
              <div className="text-center py-8 text-gray-500">No schedules created yet</div>
            ) : (
              <div className="space-y-3">
                {upcomingSchedules.map((schedule, idx) => (
                  <div
                    key={idx}
                    className="p-4 border rounded hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold text-brand-600">{schedule.work_order_code}</p>
                        <p className="text-sm text-gray-600">{schedule.machine_name} ({schedule.machine_code})</p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(schedule.work_order_status)}`}>
                        {schedule.work_order_status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                      <div>
                        <p className="text-gray-600">Type: <span className="font-semibold">{schedule.work_order_type}</span></p>
                        <p className="text-gray-600">Schedule: <span className="font-semibold">{new Date(schedule.schedule).toLocaleDateString()}</span></p>
                      </div>
                      <div>
                        <p className="text-gray-600">Operator: <span className="font-semibold">{schedule.operator}</span></p>
                        <p className="text-gray-600">Deadline: <span className="font-semibold">{new Date(schedule.deadline).toLocaleDateString()}</span></p>
                      </div>
                    </div>

                    {schedule.description && (
                      <p className="text-xs text-gray-600 mb-2">{schedule.description}</p>
                    )}

                    {schedule.work_order_status === 'Issued' && (
                      <button
                        onClick={() => handleCancel(schedule.work_order_code)}
                        disabled={formLoading}
                        className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 disabled:opacity-50"
                      >
                        Cancel Schedule
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ComponentCard>

          {/* All Schedules Table */}
          <ComponentCard title="All Schedules">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">WO Code</th>
                    <th className="px-4 py-3 font-semibold">Machine</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Schedule Date</th>
                    <th className="px-4 py-3 font-semibold">Deadline</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((schedule, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50"
                    >
                      <td className="px-4 py-3 font-semibold text-brand-600">{schedule.work_order_code}</td>
                      <td className="px-4 py-3">{schedule.machine_code}</td>
                      <td className="px-4 py-3">{schedule.work_order_type}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(schedule.work_order_status)}`}>
                          {schedule.work_order_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">{new Date(schedule.schedule).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-xs">{new Date(schedule.deadline).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ComponentCard>
        </div>
      </div>
    </>
  );
}
