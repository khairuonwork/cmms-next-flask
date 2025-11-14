'use client';

import React, { useState, useEffect } from 'react';
import PageBreadCrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { getAllUsers, getProfile } from '../../../lib/api';

interface User {
  id: string;
  username: string;
  full_name: string;
  role: string;
  workplace: string;
  workplace_location: string;
  department?: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  useEffect(() => {
    initializeData();
  }, []);

  useEffect(() => {
    filterUsers();
  }, [users, searchTerm, roleFilter, currentUser]);

  const initializeData = async () => {
    try {
      setLoading(true);
      setError('');

      const [allUsersRes, profileRes] = await Promise.all([
        getAllUsers(),
        getProfile(),
      ]);

      const current = profileRes.user;
      setCurrentUser(current);
      
      // Filter users by same workplace_location
      const sameLocationUsers = (allUsersRes.data || []).filter(
        (user: User) => user.workplace_location === current?.workplace_location
      );

      setUsers(sameLocationUsers);
    } catch (err: any) {
      setError(err.message || 'Failed to load users');
      console.error('Error loading users:', err);
    } finally {
      setLoading(false);
    }
  };

  const filterUsers = () => {
    let filtered = [...users];

    // Filter by role
    if (roleFilter !== 'all') {
      filtered = filtered.filter(user => user.role === roleFilter);
    }

    // Filter by search term (username or full_name)
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        user =>
          user.username.toLowerCase().includes(term) ||
          user.full_name.toLowerCase().includes(term)
      );
    }

    setFilteredUsers(filtered);
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'supervisor':
        return 'bg-purple-100 text-purple-800';
      case 'operator':
        return 'bg-blue-100 text-blue-800';
      case 'unassigned':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const stats = {
    total: users.length,
    supervisors: users.filter(u => u.role === 'supervisor').length,
    operators: users.filter(u => u.role === 'operator').length,
    unassigned: users.filter(u => u.role === 'unassigned').length,
  };

  return (
    <>
      <PageBreadCrumb pageTitle="Users in Your Workplace" />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <ComponentCard title="Total Users">
          <div className="p-4 text-center">
            <p className="text-gray-600 text-sm mb-1">Total Users</p>
            <p className="text-3xl font-bold text-brand-600">{stats.total}</p>
          </div>
        </ComponentCard>

        <ComponentCard title="Supervisors">
          <div className="p-4 text-center">
            <p className="text-gray-600 text-sm mb-1">Supervisors</p>
            <p className="text-3xl font-bold text-purple-600">{stats.supervisors}</p>
          </div>
        </ComponentCard>

        <ComponentCard title="Operators">
          <div className="p-4 text-center">
            <p className="text-gray-600 text-sm mb-1">Operators</p>
            <p className="text-3xl font-bold text-blue-600">{stats.operators}</p>
          </div>
        </ComponentCard>

        <ComponentCard title="Unassigned">
          <div className="p-4 text-center">
            <p className="text-gray-600 text-sm mb-1">Unassigned</p>
            <p className="text-3xl font-bold text-gray-600">{stats.unassigned}</p>
          </div>
        </ComponentCard>
      </div>

      {/* Filters and Search */}
      <ComponentCard title="Users List">
        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded text-sm">
            {error}
          </div>
        )}

        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search by name or username..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border rounded text-sm"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-4 py-2 border rounded text-sm min-w-[150px]"
          >
            <option value="all">All Roles</option>
            <option value="supervisor">Supervisors</option>
            <option value="operator">Operators</option>
            <option value="unassigned">Unassigned</option>
          </select>
        </div>

        {/* Workplace Info */}
        {currentUser && (
          <div className="mb-4 p-3 bg-brand-50 border border-brand-200 rounded text-sm">
              <p className="text-gray-700 dark:text-gray-300">
              Showing users from <span className="font-semibold text-brand-700">{currentUser.workplace_location}</span>
              {currentUser.workplace && ` (${currentUser.workplace})`}
            </p>
          </div>
        )}

        {/* Users Table */}
        {loading ? (
          <div className="text-center py-8">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {searchTerm || roleFilter !== 'all' ? 'No users match your filters' : 'No users found'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800 border-b-2">
                <tr>
                  <th className="px-4 py-3 font-semibold">Username</th>
                  <th className="px-4 py-3 font-semibold">Full Name</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Workplace</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                  >
                    <td className="px-4 py-3 font-semibold text-brand-600">{user.username}</td>
                    <td className="px-4 py-3">{user.full_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-3 py-1 rounded text-xs font-semibold ${getRoleColor(
                          user.role
                        )}`}
                      >
                        {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {user.workplace || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {user.workplace_location}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Results Summary */}
        {filteredUsers.length > 0 && (
          <div className="mt-4 pt-4 border-t text-sm text-gray-600">
            Showing {filteredUsers.length} of {users.length} users
          </div>
        )}
      </ComponentCard>
    </>
  );
}
