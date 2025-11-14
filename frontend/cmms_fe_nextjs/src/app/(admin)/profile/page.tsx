'use client';

import React, { useEffect, useState } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import UserInfoCard from '@/components/user-profile/UserInfoCard';
import { getProfile } from '../../../lib/api';

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await getProfile();
      setUser(res.user || null);
    } catch (err: any) {
      setError(err.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageBreadCrumb pageTitle="My Profile" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ComponentCard title="Profile">
            {loading ? (
              <div className="py-8 text-center">Loading profile...</div>
            ) : error ? (
              <div className="py-8 text-center text-red-600">{error}</div>
            ) : (
              <UserInfoCard user={user} />
            )}
          </ComponentCard>
        </div>

        <div>
          <ComponentCard title="Account Details">
            <div className="p-4 text-sm text-gray-700 dark:text-gray-300">
              <p><strong>Username:</strong> {user?.username || '-'}</p>
              <p><strong>Role:</strong> {user?.role || '-'}</p>
              <p><strong>Workplace:</strong> {user?.workplace || '-'}</p>
            </div>
          </ComponentCard>
        </div>
      </div>
    </>
  );
}
