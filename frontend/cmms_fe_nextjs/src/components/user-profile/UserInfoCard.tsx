"use client";
import React from "react";
import { useModal } from "../../hooks/useModal";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";

type UserProfile = {
  username?: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  role?: string;
  workplace_location?: string;
  workplace?: string;
};

export default function UserInfoCard({ user }: { user?: UserProfile }) {
  const { isOpen, openModal, closeModal } = useModal();
  const handleSave = () => {
    // Handle save logic here
    console.log('Saving changes...');
    closeModal();
  };

  const firstName = user?.first_name || user?.full_name?.split(' ')[0] || '-';
  const lastName = user?.last_name || (user?.full_name ? user.full_name.split(' ').slice(1).join(' ') : '-');
  const role = user?.role || '-';
  const workplace = user?.workplace || '-';
  const workplaceLocation = user?.workplace_location || '-';
  const username = user?.username || '-';

  return (
    <div className="p-5 border border-gray-200 rounded-2xl lg:p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h4 className="text-lg font-semibold text-gray-800 lg:mb-6">
            Personal Information
          </h4>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
            <div>
              <p className="mb-2 text-xs leading-normal text-gray-500">Full Name</p>
              <p className="text-sm font-medium text-gray-800">{user?.full_name || `${firstName} ${lastName}`}</p>
            </div>

            <div>
              <p className="mb-2 text-xs leading-normal text-gray-500">Username</p>
              <p className="text-sm font-medium text-gray-800">{username}</p>
            </div>

            <div>
              <p className="mb-2 text-xs leading-normal text-gray-500">Workplace Location</p>
              <p className="text-sm font-medium text-gray-800">{workplaceLocation}</p>
            </div>

            <div>
              <p className="mb-2 text-xs leading-normal text-gray-500">Role</p>
              <p className="text-sm font-medium text-gray-800">{role}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
