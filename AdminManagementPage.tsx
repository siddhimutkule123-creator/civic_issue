import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Plus, ShieldCheck, Users } from 'lucide-react';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { departmentSchema, type DepartmentInput } from '../../schemas/civicSchemas';
import {
  assignUserRoleAndDepartment,
  fetchDepartments,
  fetchUsersForDirectory,
  saveDepartment,
} from '../../services/adminService';
import type { AccountStatus, Department, UserProfile, UserRole } from '../../types/civic';

export function AdminManagementPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const deptForm = useForm<DepartmentInput>({
    resolver: zodResolver(departmentSchema),
  });

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [userList, deptList] = await Promise.all([
        fetchUsersForDirectory({ actorRole: user.role }),
        fetchDepartments(),
      ]);
      setUsers(userList);
      setDepartments(deptList);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUpdateUser = async (
    target: UserProfile,
    role: UserRole,
    departmentId: string | null,
    accountStatus: AccountStatus
  ) => {
    if (!user) return;
    setSavingUserId(target.uid);
    try {
      await assignUserRoleAndDepartment({
        actorUid: user.uid,
        targetUserId: target.uid,
        role,
        departmentId,
        accountStatus,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? {
                ...u,
                role,
                departmentId: role === 'officer' ? departmentId : null,
                accountStatus,
              }
            : u
        )
      );
      showToast({
        type: 'success',
        title: `Updated ${target.name}`,
        message: `Role: ${role}, Status: ${accountStatus}`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Role update failed',
        message: err instanceof Error ? err.message : 'Unable to update user permissions.',
      });
    } finally {
      setSavingUserId(null);
    }
  };

  const onCreateDepartment = async (values: DepartmentInput) => {
    const id = `dept-${values.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24)}`;
    const nextDept: Department = {
      id,
      name: values.name.trim(),
      serviceArea: values.serviceArea.trim(),
      contactInformation: values.contactInformation.trim(),
      categories: [],
    };
    try {
      await saveDepartment(nextDept);
      setDepartments((prev) => [...prev.filter((d) => d.id !== id), nextDept]);
      deptForm.reset();
      showToast({ type: 'success', title: `Saved department "${nextDept.name}"` });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Department save failed',
        message: err instanceof Error ? err.message : 'Unable to save department.',
      });
    }
  };

  if (loading) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-700">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Administrator Governance Console</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy-900">
          Officer Accounts, Roles &amp; Departments
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Role changes invoke the <code>assignUserRole</code> Cloud Function to synchronize Firebase
          Auth custom claims and Firestore profiles.
        </p>
      </div>

      {/* Users & Officer Role Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-navy-900" aria-hidden="true" />
          <h2 className="text-lg font-bold text-navy-900">Registered Accounts</h2>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">
                  User
                </th>
                <th scope="col" className="px-4 py-3">
                  Role
                </th>
                <th scope="col" className="px-4 py-3">
                  Department
                </th>
                <th scope="col" className="px-4 py-3">
                  Account Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Apply
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <UserRoleRow
                  key={u.uid}
                  account={u}
                  departments={departments}
                  saving={savingUserId === u.uid}
                  onSave={handleUpdateUser}
                />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Departments Directory */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-navy-900" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy-900">Municipal Departments</h2>
          </div>
          <ul className="mt-4 space-y-3">
            {departments.map((dept) => (
              <li key={dept.id} className="rounded-xl border border-slate-200 p-4">
                <p className="font-bold text-slate-900">{dept.name}</p>
                <p className="mt-0.5 text-xs text-slate-600">Area: {dept.serviceArea}</p>
                <p className="mt-0.5 text-xs text-slate-500">{dept.contactInformation}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-navy-900">Add / Update Department</h2>
          <form
            onSubmit={deptForm.handleSubmit(onCreateDepartment)}
            className="mt-4 space-y-4"
            noValidate
          >
            <div>
              <label htmlFor="dept-name" className="block text-xs font-semibold text-slate-700">
                Department Name
              </label>
              <input
                id="dept-name"
                type="text"
                {...deptForm.register('name')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="e.g. Urban Forestry & Parks"
              />
              {deptForm.formState.errors.name ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {deptForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="dept-area" className="block text-xs font-semibold text-slate-700">
                Service Area
              </label>
              <input
                id="dept-area"
                type="text"
                {...deptForm.register('serviceArea')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="e.g. Municipal Zones 1–12"
              />
              {deptForm.formState.errors.serviceArea ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {deptForm.formState.errors.serviceArea.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="dept-contact" className="block text-xs font-semibold text-slate-700">
                Contact Information
              </label>
              <input
                id="dept-contact"
                type="text"
                {...deptForm.register('contactInformation')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="e.g. parks@civicconnect.gov • Ext. 4700"
              />
              {deptForm.formState.errors.contactInformation ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {deptForm.formState.errors.contactInformation.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={deptForm.formState.isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Save Department
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

function UserRoleRow({
  account,
  departments,
  saving,
  onSave,
}: {
  account: UserProfile;
  departments: Department[];
  saving: boolean;
  onSave: (
    user: UserProfile,
    role: UserRole,
    departmentId: string | null,
    accountStatus: AccountStatus
  ) => Promise<void>;
}) {
  const [role, setRole] = useState<UserRole>(account.role);
  const [departmentId, setDepartmentId] = useState<string>(
    account.departmentId ?? departments[0]?.id ?? 'dept-roads'
  );
  const [status, setStatus] = useState<AccountStatus>(account.accountStatus);

  return (
    <tr>
      <td className="px-4 py-3">
        <p className="font-semibold text-slate-900">{account.name}</p>
        <p className="text-xs text-slate-500">{account.email}</p>
      </td>
      <td className="px-4 py-3">
        <label htmlFor={`role-${account.uid}`} className="sr-only">
          Role for {account.name}
        </label>
        <select
          id={`role-${account.uid}`}
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="citizen">citizen</option>
          <option value="officer">officer</option>
          <option value="admin">admin</option>
        </select>
      </td>
      <td className="px-4 py-3">
        {role === 'officer' ? (
          <>
            <label htmlFor={`dept-${account.uid}`} className="sr-only">
              Department for {account.name}
            </label>
            <select
              id={`dept-${account.uid}`}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </>
        ) : (
          <span className="text-xs text-slate-400">N/A</span>
        )}
      </td>
      <td className="px-4 py-3">
        <label htmlFor={`status-${account.uid}`} className="sr-only">
          Status for {account.name}
        </label>
        <select
          id={`status-${account.uid}`}
          value={status}
          onChange={(e) => setStatus(e.target.value as AccountStatus)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="active">active</option>
          <option value="suspended">suspended</option>
        </select>
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave(account, role, role === 'officer' ? departmentId : null, status)}
          className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Update'}
        </button>
      </td>
    </tr>
  );
}
