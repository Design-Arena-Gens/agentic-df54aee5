'use client';

import { useEffect, useState } from 'react';
import { getDB, Account, JournalEntry } from '@/lib/db';
import { format } from 'date-fns';
import { updateAllAccountBalances } from '@/lib/accounting';

export default function JournalPage() {
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<'date' | 'description'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Form state
  const [formData, setFormData] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    description: '',
    entries: [
      { accountId: 0, accountName: '', debit: 0, credit: 0 },
      { accountId: 0, accountName: '', debit: 0, credit: 0 },
    ],
  });
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const db = await getDB();
    const journalData = await db.getAll('journalEntries');
    const accountData = await db.getAll('accounts');

    setJournals(journalData.sort((a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime()
    ));
    setAccounts(accountData);
  }

  function validateForm(): boolean {
    const newErrors: string[] = [];

    if (!formData.description.trim()) {
      newErrors.push('Description is required');
    }

    const totalDebit = formData.entries.reduce((sum, e) => sum + (e.debit || 0), 0);
    const totalCredit = formData.entries.reduce((sum, e) => sum + (e.credit || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      newErrors.push(`Total debits (₹${totalDebit.toFixed(2)}) must equal total credits (₹${totalCredit.toFixed(2)})`);
    }

    if (totalDebit === 0 && totalCredit === 0) {
      newErrors.push('At least one debit or credit entry is required');
    }

    formData.entries.forEach((entry, idx) => {
      if ((entry.debit > 0 || entry.credit > 0) && !entry.accountId) {
        newErrors.push(`Account is required for entry ${idx + 1}`);
      }
      if (entry.debit > 0 && entry.credit > 0) {
        newErrors.push(`Entry ${idx + 1} cannot have both debit and credit`);
      }
    });

    setErrors(newErrors);
    return newErrors.length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!validateForm()) return;

    const db = await getDB();

    const validEntries = formData.entries.filter(e => e.accountId && (e.debit > 0 || e.credit > 0));

    const journalEntry: JournalEntry = {
      date: new Date(formData.date),
      description: formData.description,
      entries: validEntries,
      createdAt: new Date(),
    };

    await db.add('journalEntries', journalEntry);
    await updateAllAccountBalances();

    setFormData({
      date: format(new Date(), 'yyyy-MM-dd'),
      description: '',
      entries: [
        { accountId: 0, accountName: '', debit: 0, credit: 0 },
        { accountId: 0, accountName: '', debit: 0, credit: 0 },
      ],
    });
    setErrors([]);
    setShowForm(false);
    loadData();
  }

  function updateEntry(index: number, field: string, value: any) {
    const newEntries = [...formData.entries];

    if (field === 'accountId') {
      const account = accounts.find(a => a.id === parseInt(value));
      newEntries[index].accountId = parseInt(value);
      newEntries[index].accountName = account?.name || '';
    } else {
      newEntries[index] = { ...newEntries[index], [field]: value };
    }

    setFormData({ ...formData, entries: newEntries });
  }

  function addEntry() {
    setFormData({
      ...formData,
      entries: [...formData.entries, { accountId: 0, accountName: '', debit: 0, credit: 0 }],
    });
  }

  function removeEntry(index: number) {
    if (formData.entries.length > 2) {
      const newEntries = formData.entries.filter((_, i) => i !== index);
      setFormData({ ...formData, entries: newEntries });
    }
  }

  const filteredJournals = journals
    .filter(j =>
      j.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.entries.some(e => e.accountName.toLowerCase().includes(searchTerm.toLowerCase()))
    )
    .sort((a, b) => {
      const aValue = sortField === 'date' ? new Date(a.date).getTime() : a.description;
      const bValue = sortField === 'date' ? new Date(b.date).getTime() : b.description;

      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

  const totalDebit = formData.entries.reduce((sum, e) => sum + (Number(e.debit) || 0), 0);
  const totalCredit = formData.entries.reduce((sum, e) => sum + (Number(e.credit) || 0), 0);

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Journal Entries</h1>
          <p className="text-gray-600 mt-2">Record and manage all transactions</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary"
        >
          {showForm ? 'Cancel' : '+ New Entry'}
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="card mb-8">
          <h2 className="text-xl font-bold mb-4">New Journal Entry</h2>

          {errors.length > 0 && (
            <div className="mb-4 p-4 bg-danger-50 border border-danger-200 rounded-lg">
              <p className="font-semibold text-danger-700 mb-2">Please fix the following errors:</p>
              <ul className="list-disc list-inside text-danger-600">
                {errors.map((error, idx) => (
                  <li key={idx}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="date">Date</label>
                <input
                  id="date"
                  type="date"
                  className="input-field"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="description">Description</label>
                <input
                  id="description"
                  type="text"
                  className="input-field"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter transaction description"
                  required
                />
              </div>
            </div>

            <div className="mb-4">
              <h3 className="font-semibold mb-2">Entries</h3>
              <div className="space-y-3">
                {formData.entries.map((entry, index) => (
                  <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 bg-gray-50 rounded-lg">
                    <div>
                      <label className="label text-xs" htmlFor={`account-${index}`}>Account</label>
                      <select
                        id={`account-${index}`}
                        className="input-field"
                        value={entry.accountId}
                        onChange={(e) => updateEntry(index, 'accountId', e.target.value)}
                      >
                        <option value={0}>Select Account</option>
                        {accounts.map(acc => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} ({acc.type})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs" htmlFor={`debit-${index}`}>Debit</label>
                      <input
                        id={`debit-${index}`}
                        type="number"
                        step="0.01"
                        min="0"
                        className="input-field"
                        value={entry.debit || ''}
                        onChange={(e) => updateEntry(index, 'debit', parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="label text-xs" htmlFor={`credit-${index}`}>Credit</label>
                      <input
                        id={`credit-${index}`}
                        type="number"
                        step="0.01"
                        min="0"
                        className="input-field"
                        value={entry.credit || ''}
                        onChange={(e) => updateEntry(index, 'credit', parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => removeEntry(index)}
                        className="btn-danger w-full"
                        disabled={formData.entries.length <= 2}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex justify-between items-center">
                <button type="button" onClick={addEntry} className="btn-secondary">
                  + Add Entry
                </button>
                <div className="text-sm font-semibold">
                  <span className="mr-4">Total Debit: ₹{totalDebit.toFixed(2)}</span>
                  <span className={totalDebit === totalCredit && totalDebit > 0 ? 'text-success-600' : 'text-danger-600'}>
                    Total Credit: ₹{totalCredit.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button type="submit" className="btn-success">
                Save Entry
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              className="input-field"
              placeholder="Search by description or account..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search journal entries"
            />
          </div>
          <div className="flex gap-2">
            <select
              className="input-field"
              value={sortField}
              onChange={(e) => setSortField(e.target.value as 'date' | 'description')}
              aria-label="Sort by field"
            >
              <option value="date">Sort by Date</option>
              <option value="description">Sort by Description</option>
            </select>
            <button
              className="btn-secondary"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              aria-label={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </button>
          </div>
        </div>
      </div>

      {/* Journal List */}
      <div className="card">
        <h2 className="text-xl font-bold mb-4">All Entries ({filteredJournals.length})</h2>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Accounts</th>
                <th className="text-right">Debit</th>
                <th className="text-right">Credit</th>
              </tr>
            </thead>
            <tbody>
              {filteredJournals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-gray-400">
                    No journal entries found. Create your first entry to get started.
                  </td>
                </tr>
              ) : (
                filteredJournals.map((journal) => (
                  <tr key={journal.id}>
                    <td className="font-medium">
                      {format(new Date(journal.date), 'dd/MM/yyyy')}
                    </td>
                    <td>{journal.description}</td>
                    <td>
                      <div className="space-y-1">
                        {journal.entries.map((entry, idx) => (
                          <div key={idx} className="text-sm">
                            {entry.accountName}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="space-y-1">
                        {journal.entries.map((entry, idx) => (
                          <div key={idx} className="text-sm">
                            {entry.debit > 0 ? `₹${entry.debit.toFixed(2)}` : '-'}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="space-y-1">
                        {journal.entries.map((entry, idx) => (
                          <div key={idx} className="text-sm">
                            {entry.credit > 0 ? `₹${entry.credit.toFixed(2)}` : '-'}
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
