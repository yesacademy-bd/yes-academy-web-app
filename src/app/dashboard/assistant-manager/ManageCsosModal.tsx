'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, UserPlus, CheckCircle, Ban, Users } from 'lucide-react'
import { CsoMaster, BRANCH_OPTIONS } from './types'
import { createCso, toggleCsoActive } from './actions'

export default function ManageCsosModal({
  isOpen,
  onClose,
  csos,
  defaultBranch,
  onCsosChange,
  onToast,
}: {
  isOpen: boolean
  onClose: () => void
  csos: CsoMaster[]
  defaultBranch: string
  onCsosChange: (updated: CsoMaster[]) => void
  onToast: (type: 'success' | 'error', msg: string) => void
}) {
  const [name, setName] = useState('')
  const [employeeCode, setEmployeeCode] = useState('')
  const [branchName, setBranchName] = useState(defaultBranch)
  const [isSaving, setIsSaving] = useState(false)
  const [filterText, setFilterText] = useState('')

  if (!isOpen) return null

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setIsSaving(true)
    const res = await createCso({ name, employee_code: employeeCode, branch_name: branchName })
    setIsSaving(false)
    if (res.success && res.cso) {
      onCsosChange([...csos, res.cso].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      setEmployeeCode('')
      onToast('success', res.message || 'CSO added.')
    } else {
      onToast('error', res.message || 'Could not add CSO.')
    }
  }

  const handleToggle = async (cso: CsoMaster) => {
    const res = await toggleCsoActive(cso.id, !cso.is_active)
    if (res.success && res.cso) {
      onCsosChange(csos.map((c) => (c.id === cso.id ? res.cso! : c)))
      onToast('success', res.message || 'CSO status updated.')
    } else {
      onToast('error', res.message || 'Failed to update CSO status.')
    }
  }

  const filtered = csos.filter(
    (c) =>
      c.name.toLowerCase().includes(filterText.toLowerCase()) ||
      (c.employee_code || '').toLowerCase().includes(filterText.toLowerCase())
  )

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 15, 35, 0.85)', backdropFilter: 'blur(6px)' }}
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between bg-slate-800/70">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-400" />
            <h3 className="text-lg font-bold text-white" style={{ WebkitTextFillColor: '#ffffff' }}>
              Manage CSO Master Directory
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <form onSubmit={handleAdd} className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-bold text-sky-300 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" /> Add New CSO
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="CSO Full Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3 py-2 rounded-lg text-sm bg-slate-900 border border-slate-600 text-white"
              />
              <input
                type="text"
                placeholder="Employee Code (Optional)"
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                className="px-3 py-2 rounded-lg text-sm bg-slate-900 border border-slate-600 text-white"
              />
              <select
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                className="px-3 py-2 rounded-lg text-sm bg-slate-900 border border-slate-600 text-white"
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-[#174A85] hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {isSaving ? 'Adding...' : 'Add CSO'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-300">
                Registered CSOs ({csos.length})
              </span>
              <input
                type="text"
                placeholder="Search CSOs..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 border border-slate-600 text-white w-48"
              />
            </div>

            <div className="border border-slate-700 rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-800 text-slate-300 text-xs uppercase">
                    <th className="p-3">CSO Name</th>
                    <th className="p-3">Code</th>
                    <th className="p-3">Branch</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/40">
                      <td className="p-3 font-medium text-white">{c.name}</td>
                      <td className="p-3 text-slate-400 font-mono text-xs">{c.employee_code || '—'}</td>
                      <td className="p-3 text-slate-300 text-xs">{c.branch_name}</td>
                      <td className="p-3">
                        {c.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            <CheckCircle className="w-3 h-3" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-700 text-slate-300 border border-slate-600">
                            <Ban className="w-3 h-3" /> Inactive
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggle(c)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                            c.is_active
                              ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30'
                          }`}
                        >
                          {c.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400 text-xs">
                        No CSOs found. Add your first CSO above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
