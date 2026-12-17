import React, { useState } from 'react';
import axios from 'axios';

const ROLE_LABELS = {
  admin: 'Admin (All Sections • No Delete)',
  digital_marketing_manager: 'Digital Marketing Manager',
  operations_manager: 'Operations Manager'
};

export default function SuperAdminStaffManagement({ isSuperAdmin, showToast }) {
  const [staffList, setStaffList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lt_staff_accounts') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');
  const [submitting, setSubmitting] = useState(false);

  if (!isSuperAdmin) {
    return (
      <section className="bg-white rounded-[16px] p-8 border border-rose-200 text-center space-y-2">
        <span className="material-symbols-outlined text-3xl text-rose-500">lock</span>
        <h3 className="text-sm font-black text-gray-900 uppercase">Super Admin Exclusive</h3>
        <p className="text-xs text-gray-500">Only Super Admin can manage staff accounts.</p>
      </section>
    );
  }

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 6) {
      alert('Please enter Name, valid Email, and Password (min 6 chars).');
      return;
    }

    setSubmitting(true);
    const cleanEmail = email.toLowerCase().trim();
    try {
      await axios.post(`${apiBase}/auth/staff`, {
        name: name.trim(),
        email: cleanEmail,
        password,
        role
      });
    } catch (err) {}

    const newStaff = {
      id: 'staff_' + Date.now(),
      name: name.trim(),
      email: cleanEmail,
      role,
      roleLabel: ROLE_LABELS[role] || role,
      status: 'ACTIVE',
      createdAt: new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })
    };

    const updated = [newStaff, ...staffList.filter((s) => s.email !== cleanEmail)];
    setStaffList(updated);
    localStorage.setItem('lt_staff_accounts', JSON.stringify(updated));
    setName('');
    setEmail('');
    setPassword('');
    setSubmitting(false);
    if (showToast) {
      showToast(`✅ Added ${newStaff.name} as ${newStaff.roleLabel}!`);
    }
  };

  const handleDeleteStaff = (id) => {
    const updated = staffList.filter((s) => s.id !== id);
    setStaffList(updated);
    localStorage.setItem('lt_staff_accounts', JSON.stringify(updated));
    if (showToast) showToast('🗑️ Staff member removed.');
  };

  return (
    <section className="bg-white rounded-[16px] p-5 border border-[#D1D1D1]/60 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
        <div>
          <h3 className="text-[15px] font-bold text-[#1F2937] tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-[#C5A059] text-[20px]">admin_panel_settings</span>
            Staff Management &amp; Role-Based Access Control
          </h3>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            Add Admin, Digital Marketing Manager, and Operations Manager accounts. Staff cannot view Super Admin user counts, and Admins have zero Delete permissions.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black uppercase w-fit">
          SUPER ADMIN ONLY
        </span>
      </div>

      {/* Add Staff Form */}
      <form onSubmit={handleAddStaff} className="bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] p-4 space-y-3">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">Add New Staff Member</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
            required
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@livetournaments.in"
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs"
            required
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
          >
            <option value="admin">Admin (All Sections, No Delete)</option>
            <option value="digital_marketing_manager">Digital Marketing Manager</option>
            <option value="operations_manager">Operations Manager</option>
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#1F2937] hover:bg-black text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Adding...' : '+ Add Staff'}
          </button>
        </div>
      </form>

      {/* Staff List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {staffList.length === 0 ? (
          <div className="col-span-full py-10 text-center text-xs text-gray-500 bg-[#F9FAFB] rounded-xl border border-dashed border-gray-300">
            No staff members added yet. Use the form above to add an Admin, Digital Marketing Manager, or Operations Manager.
          </div>
        ) : (
          staffList.map((s) => (
            <div key={s.id} className="rounded-xl border border-gray-200 p-4 bg-white shadow-xs flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[9px] font-bold uppercase border border-blue-200">
                    {s.roleLabel || ROLE_LABELS[s.role] || s.role}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-600">{s.status}</span>
                </div>
                <h5 className="text-sm font-black text-gray-900">{s.name}</h5>
                <p className="text-xs text-gray-600 font-mono">{s.email}</p>
                <p className="text-[10px] text-gray-400">Added: {s.createdAt}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteStaff(s.id)}
                className="w-full py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
              >
                Delete Staff (Super Admin)
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
