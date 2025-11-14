'use client';

import React, { useState, useEffect } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { listComplianceReviews, approveComplianceReview, rejectComplianceReview, getUserRole } from '../../../lib/api';
import { useRouter } from 'next/navigation';

interface ComplianceReview {
  review_code: string;
  work_order_code: string;
  reviewer: string;
  status: string;
  findings: string;
  actions: string;
  correction_action: string;
  comments: string;
  decided_at: string;
  created_at: string;
  updated_at: string;
}

export default function ComplianceReviewPage() {
  const [reviews, setReviews] = useState<ComplianceReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedReview, setSelectedReview] = useState<ComplianceReview | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  
  // Approve fields
  const [approveFindings, setApproveFindings] = useState('');
  const [approveActions, setApproveActions] = useState('');
  const [approveComments, setApproveComments] = useState('');
  
  // Reject fields
  const [rejectFindings, setRejectFindings] = useState('');
  const [rejectActions, setRejectActions] = useState('');
  const [correctionAction, setCorrectionAction] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  
  const router = useRouter();

  useEffect(() => {
    const role = getUserRole();
    if (role !== 'supervisor') {
      router.push('/');
      return;
    }
    setUserRole(role);
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await listComplianceReviews();
      setReviews(response.data || []);
    } catch (err: any) {
      // Handle 403 Forbidden (permission denied)
      if (err.status === 403) {
        setError('You do not have permission to view compliance reviews. Only supervisors can access compliance reviews.');
      } else if (err.status === 401) {
        setError('Your session has expired. Please log in again.');
      } else {
        setError(err.message || 'Failed to load reviews');
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending':
        return 'bg-blue-100 text-blue-800';
      case 'Approved':
        return 'bg-green-100 text-green-800';
      case 'Rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleApprove = async () => {
    if (!selectedReview) return;
    try {
      setActionLoading(true);
      await approveComplianceReview(selectedReview.review_code, {
        findings: approveFindings,
        actions: approveActions,
        comments: approveComments,
      });
      
      setReviews(reviews.map(r =>
        r.review_code === selectedReview.review_code
          ? { ...r, status: 'Approved', findings: approveFindings, actions: approveActions, comments: approveComments }
          : r
      ));
      
      setShowApproveModal(false);
      resetApproveFields();
      setSelectedReview(null);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to approve review');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReview) return;
    try {
      setActionLoading(true);
      await rejectComplianceReview(selectedReview.review_code, {
        findings: rejectFindings,
        actions: rejectActions,
        correction_action: correctionAction,
        reason: rejectReason,
      });
      
      setReviews(reviews.map(r =>
        r.review_code === selectedReview.review_code
          ? { ...r, status: 'Rejected', findings: rejectFindings, actions: rejectActions, correction_action: correctionAction }
          : r
      ));
      
      setShowRejectModal(false);
      resetRejectFields();
      setSelectedReview(null);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to reject review');
    } finally {
      setActionLoading(false);
    }
  };

  const resetApproveFields = () => {
    setApproveFindings('');
    setApproveActions('');
    setApproveComments('');
  };

  const resetRejectFields = () => {
    setRejectFindings('');
    setRejectActions('');
    setCorrectionAction('');
    setRejectReason('');
  };

  const pendingReviews = reviews.filter(r => r.status === 'Pending');

  return (
    <>
      <PageBreadCrumb pageTitle="Compliance Review" />
      <div className="grid grid-cols-1 gap-6">
        <ComponentCard title="Compliance Reviews">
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
              <span>Loading reviews...</span>
            </div>
          ) : reviews.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No compliance reviews found
            </div>
          ) : (
            <div className="space-y-4">
              {/* Pending count */}
              <div className="bg-blue-50 p-3 rounded">
                <span className="text-sm font-semibold text-blue-900">
                  {pendingReviews.length} Pending Review(s)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Review Code</th>
                      <th className="px-4 py-3 font-semibold">WO Code</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Findings</th>
                      <th className="px-4 py-3 font-semibold">Created</th>
                      <th className="px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((review, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        <td className="px-4 py-3 font-semibold text-brand-600">{review.review_code}</td>
                        <td className="px-4 py-3">{review.work_order_code}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(review.status)}`}>
                            {review.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {review.findings?.substring(0, 30) || '-'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {new Date(review.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          {review.status === 'Pending' && (
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setSelectedReview(review);
                                  setShowApproveModal(true);
                                }}
                                disabled={actionLoading}
                                className="px-2 py-1 bg-green-500 text-white text-xs rounded hover:bg-green-600 disabled:opacity-50"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedReview(review);
                                  setShowRejectModal(true);
                                }}
                                disabled={actionLoading}
                                className="px-2 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </ComponentCard>
      </div>

      {/* Approve Modal */}
      {showApproveModal && selectedReview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Approve Compliance Review</h3>
            <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
              Review Code: <span className="font-semibold">{selectedReview.review_code}</span>
            </p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Findings</label>
                <textarea
                  value={approveFindings}
                  onChange={(e) => setApproveFindings(e.target.value)}
                  placeholder="Document findings..."
                  className="w-full border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  rows={3}
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Actions/Recommendations</label>
                <textarea
                  value={approveActions}
                  onChange={(e) => setApproveActions(e.target.value)}
                  placeholder="Recommended actions..."
                  className="w-full border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  rows={2}
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Comments</label>
                <textarea
                  value={approveComments}
                  onChange={(e) => setApproveComments(e.target.value)}
                  placeholder="Additional comments..."
                  className="w-full border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  rows={2}
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowApproveModal(false);
                  resetApproveFields();
                }}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded text-sm hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-900 dark:text-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={handleApprove}
                disabled={actionLoading}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50"
              >
                {actionLoading ? 'Approving...' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedReview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">Reject Compliance Review</h3>
            <p className="mb-4 text-sm text-gray-600">
              Review Code: <span className="font-semibold">{selectedReview.review_code}</span>
            </p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">Findings</label>
                <textarea
                  value={rejectFindings}
                  onChange={(e) => setRejectFindings(e.target.value)}
                  placeholder="What were the issues found..."
                  className="w-full border rounded px-3 py-2 text-sm"
                  rows={2}
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-2">Correction Action Required</label>
                <textarea
                  value={correctionAction}
                  onChange={(e) => setCorrectionAction(e.target.value)}
                  placeholder="What must be corrected..."
                  className="w-full border rounded px-3 py-2 text-sm"
                  rows={3}
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-2">Reason for Rejection</label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Why is this being rejected..."
                  className="w-full border rounded px-3 py-2 text-sm"
                  rows={2}
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  resetRejectFields();
                }}
                className="flex-1 px-4 py-2 border rounded text-sm hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={actionLoading || !correctionAction.trim()}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded text-sm hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
