'use client';

import { useEffect, useState } from 'react';
import { getDB, Party } from '@/lib/db';

export default function PartiesPage() {
  const [parties, setParties] = useState<Party[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'customer' | 'vendor'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  const [formData, setFormData] = useState<Partial<Party>>({
    type: 'customer',
    name: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
    gstin: '',
    creditLimit: 0,
    creditDays: 0,
  });

  useEffect(() => {
    loadParties();
  }, []);

  async function loadParties() {
    const db = await getDB();
    const partyData = await db.getAll('parties');
    setParties(partyData);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const db = await getDB();

    const party: Party = {
      ...formData as Party,
      createdAt: new Date(),
    };

    if (editingId) {
      await db.put('parties', { ...party, id: editingId });
      setEditingId(null);
    } else {
      await db.add('parties', party);
    }

    resetForm();
    loadParties();
  }

  function resetForm() {
    setFormData({
      type: 'customer',
      name: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      phone: '',
      email: '',
      gstin: '',
      creditLimit: 0,
      creditDays: 0,
    });
    setShowForm(false);
    setEditingId(null);
  }

  async function handleEdit(party: Party) {
    setFormData(party);
    setEditingId(party.id!);
    setShowForm(true);
  }

  async function handleDelete(id: number) {
    if (confirm('Are you sure you want to delete this party?')) {
      const db = await getDB();
      await db.delete('parties', id);
      loadParties();
    }
  }

  const filteredParties = parties
    .filter(p => filterType === 'all' || p.type === filterType)
    .filter(p =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.includes(searchTerm) ||
      p.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Party Management</h1>
          <p className="text-gray-600 mt-2">Manage customers and vendors</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary"
        >
          {showForm ? 'Cancel' : '+ New Party'}
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="card mb-8">
          <h2 className="text-xl font-bold mb-4">
            {editingId ? 'Edit Party' : 'New Party'}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="label">Party Type</label>
              <div className="flex gap-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="type"
                    value="customer"
                    checked={formData.type === 'customer'}
                    onChange={(e) => setFormData({ ...formData, type: 'customer' })}
                    className="mr-2"
                  />
                  Customer (Sundry Debtor)
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="type"
                    value="vendor"
                    checked={formData.type === 'vendor'}
                    onChange={(e) => setFormData({ ...formData, type: 'vendor' })}
                    className="mr-2"
                  />
                  Vendor (Sundry Creditor)
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="name">Name *</label>
                <input
                  id="name"
                  type="text"
                  className="input-field"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="phone">Phone *</label>
                <input
                  id="phone"
                  type="tel"
                  className="input-field"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  className="input-field"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="gstin">GSTIN</label>
                <input
                  id="gstin"
                  type="text"
                  className="input-field"
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                  maxLength={15}
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="label" htmlFor="address">Address</label>
              <input
                id="address"
                type="text"
                className="input-field"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="city">City</label>
                <input
                  id="city"
                  type="text"
                  className="input-field"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="state">State</label>
                <input
                  id="state"
                  type="text"
                  className="input-field"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="pincode">Pincode</label>
                <input
                  id="pincode"
                  type="text"
                  className="input-field"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  maxLength={6}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="creditLimit">Credit Limit (₹)</label>
                <input
                  id="creditLimit"
                  type="number"
                  className="input-field"
                  value={formData.creditLimit}
                  onChange={(e) => setFormData({ ...formData, creditLimit: parseFloat(e.target.value) || 0 })}
                  min="0"
                  step="0.01"
                />
              </div>
              <div>
                <label className="label" htmlFor="creditDays">Credit Days</label>
                <input
                  id="creditDays"
                  type="number"
                  className="input-field"
                  value={formData.creditDays}
                  onChange={(e) => setFormData({ ...formData, creditDays: parseInt(e.target.value) || 0 })}
                  min="0"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button type="submit" className="btn-success">
                {editingId ? 'Update' : 'Save'}
              </button>
              <button type="button" onClick={resetForm} className="btn-secondary">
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
              placeholder="Search by name, phone, or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search parties"
            />
          </div>
          <div className="flex gap-2">
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filterType === 'all'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
              onClick={() => setFilterType('all')}
            >
              All
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filterType === 'customer'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
              onClick={() => setFilterType('customer')}
            >
              Customers
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filterType === 'vendor'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
              onClick={() => setFilterType('vendor')}
            >
              Vendors
            </button>
          </div>
        </div>
      </div>

      {/* Party List */}
      <div className="card">
        <h2 className="text-xl font-bold mb-4">Parties ({filteredParties.length})</h2>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Name</th>
                <th>Contact</th>
                <th>Location</th>
                <th>GSTIN</th>
                <th>Credit Terms</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredParties.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-400">
                    No parties found. Add your first customer or vendor to get started.
                  </td>
                </tr>
              ) : (
                filteredParties.map((party) => (
                  <tr key={party.id}>
                    <td>
                      <span
                        className={`px-2 py-1 rounded text-xs font-semibold ${
                          party.type === 'customer'
                            ? 'bg-primary-100 text-primary-800'
                            : 'bg-success-100 text-success-800'
                        }`}
                      >
                        {party.type === 'customer' ? 'Customer' : 'Vendor'}
                      </span>
                    </td>
                    <td className="font-medium">{party.name}</td>
                    <td>
                      <div className="text-sm">
                        <div>{party.phone}</div>
                        {party.email && <div className="text-gray-500">{party.email}</div>}
                      </div>
                    </td>
                    <td>
                      <div className="text-sm">
                        {party.city && party.state ? `${party.city}, ${party.state}` : party.city || party.state || '-'}
                      </div>
                    </td>
                    <td className="text-sm">{party.gstin || '-'}</td>
                    <td className="text-sm">
                      {party.creditLimit ? `₹${party.creditLimit.toLocaleString('en-IN')}` : '-'}
                      {party.creditDays ? ` / ${party.creditDays} days` : ''}
                    </td>
                    <td>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(party)}
                          className="text-primary-600 hover:text-primary-800 font-medium text-sm"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(party.id!)}
                          className="text-danger-600 hover:text-danger-800 font-medium text-sm"
                        >
                          Delete
                        </button>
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
