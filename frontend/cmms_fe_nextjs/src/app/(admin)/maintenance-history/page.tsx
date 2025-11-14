"use client";

import React, { useState, useEffect } from "react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import { listMaintenanceHistory, getUserRole } from '../../../lib/api';
import { useRouter } from 'next/navigation';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface MaintenanceHistoryRecord {
  work_order: string;
  machine: string;
  reviewer: string;
  status: string;
  findings: string;
  actions: string;
  comments: string;
  interval_hours: number;
  reviewed_at: string;
  created_at: string;
  updated_at: string;
}

export default function MaintenanceHistoryPage() {
  const [history, setHistory] = useState<MaintenanceHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState('');
  const router = useRouter();

  useEffect(() => {
    const role = getUserRole();
    if (!role) {
      router.push('/signin');
      return;
    }
    setUserRole(role);
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await listMaintenanceHistory();
      setHistory(response.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load maintenance history');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Approved':
        return 'bg-green-100 text-green-800';
      case 'Rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const exportToPDF = async (record: MaintenanceHistoryRecord) => {
    try {
      // Create temporary container for PDF content
      const element = document.createElement('div');
      element.style.padding = '20px';
      element.style.width = '210mm';
      element.style.backgroundColor = '#ffffff';
      element.style.fontFamily = 'Arial, sans-serif';
      
      // Header
      const header = document.createElement('h1');
      header.textContent = 'Maintenance History Report';
      header.style.color = '#333';
      header.style.borderBottom = '2px solid #ccc';
      header.style.paddingBottom = '10px';
      header.style.marginBottom = '20px';
      element.appendChild(header);

      // Content rows
      const fields = [
        { label: 'Work Order', value: record.work_order },
        { label: 'Machine', value: record.machine },
        { label: 'Reviewer', value: record.reviewer },
        { label: 'Status', value: record.status },
        { label: 'Findings', value: record.findings || '-' },
        { label: 'Actions Recommended', value: record.actions || '-' },
        { label: 'Comments', value: record.comments || '-' },
        { label: 'Interval Hours', value: record.interval_hours.toString() },
        { label: 'Reviewed Date', value: new Date(record.reviewed_at).toLocaleDateString() },
        { label: 'Created Date', value: new Date(record.created_at).toLocaleDateString() },
      ];

      fields.forEach((field, idx) => {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.margin = '12px 0';
        row.style.borderBottom = idx === fields.length - 1 ? 'none' : '1px solid #eee';
        row.style.paddingBottom = '8px';

        const label = document.createElement('span');
        label.textContent = field.label + ':';
        label.style.fontWeight = 'bold';
        label.style.color = '#666';
        label.style.minWidth = '150px';
        label.style.marginRight = '20px';

        const value = document.createElement('span');
        value.textContent = field.value;
        value.style.color = '#333';
        value.style.flex = '1';
        value.style.wordWrap = 'break-word';

        row.appendChild(label);
        row.appendChild(value);
        element.appendChild(row);
      });

      // Append to body temporarily
      document.body.appendChild(element);

      // Convert to canvas
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
      });

      // Create PDF
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 210; // A4 width in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      // Add images to PDF
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= 297; // A4 height in mm

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= 297;
      }

      // Save PDF
      const filename = `maintenance_${record.work_order}_${new Date().getTime()}.pdf`;
      pdf.save(filename);

      // Clean up
      document.body.removeChild(element);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  const filteredHistory = history.filter((item) => {
    if (filterStatus && item.status !== filterStatus) return false;
    return true;
  });

  const stats = {
    total: filteredHistory.length,
    approved: filteredHistory.filter((h) => h.status === 'Approved').length,
    rejected: filteredHistory.filter((h) => h.status === 'Rejected').length,
  };

  return (
    <>
      <PageBreadCrumb pageTitle="Maintenance History" />
      <div className="grid grid-cols-1 gap-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <ComponentCard title="Total Records">
            <div className="p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Records</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
          </ComponentCard>
          <ComponentCard title="Approved">
            <div className="p-4">
              <p className="text-sm text-green-600 mb-1">Approved</p>
              <p className="text-2xl font-bold text-green-600">{stats.approved}</p>
            </div>
          </ComponentCard>
          <ComponentCard title="Rejected">
            <div className="p-4">
              <p className="text-sm text-red-600 mb-1">Rejected</p>
              <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
            </div>
          </ComponentCard>
        </div>

        {/* History Table */}
        <ComponentCard title="Maintenance Records">
          {error && (
            <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
              {error}
            </div>
          )}

          {/* Filter */}
          <div className="mb-4">
            <label className="block text-sm font-semibold mb-1 text-gray-900 dark:text-gray-100">Filter by Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            >
              <option value="">All Status</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-8">
              <span>Loading maintenance history...</span>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              No maintenance records found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Work Order</th>
                    <th className="px-4 py-3 font-semibold">Machine</th>
                    <th className="px-4 py-3 font-semibold">Reviewer</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Findings</th>
                    <th className="px-4 py-3 font-semibold">Reviewed Date</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.map((record, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <td className="px-4 py-3 font-semibold text-brand-600">{record.work_order}</td>
                      <td className="px-4 py-3">{record.machine}</td>
                      <td className="px-4 py-3">{record.reviewer}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(record.status)}`}>
                          {record.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs max-w-xs truncate" title={record.findings || ''}>
                        {record.findings || '-'}
                      </td>
                      <td className="px-4 py-3 text-xs">{new Date(record.reviewed_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-xs">
                        <button
                          onClick={() => exportToPDF(record)}
                          className="px-2 py-1 bg-brand-600 text-white rounded hover:bg-brand-700 text-xs font-semibold"
                        >
                          📄 Export
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ComponentCard>

        {/* Details View */}
        {filteredHistory.length > 0 && (
          <ComponentCard title="Recent Record Details">
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded">
              {(() => {
                const latest = filteredHistory[0];
                return (
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Work Order</p>
                      <p className="text-brand-600 font-semibold">{latest.work_order}</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Findings</p>
                      <p className="text-gray-700 dark:text-gray-300">{latest.findings || '-'}</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Actions Recommended</p>
                      <p className="text-gray-700 dark:text-gray-300">{latest.actions || '-'}</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Comments</p>
                      <p className="text-gray-700 dark:text-gray-300">{latest.comments || '-'}</p>
                    </div>
                  </div>
                );
              })()}
            </div>
          </ComponentCard>
        )}
      </div>
    </>
  );
}
