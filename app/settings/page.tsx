'use client';

import { useEffect, useState } from 'react';
import { getDB, Settings } from '@/lib/db';

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({
    id: 1,
    companyName: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
    gstin: '',
    pan: '',
    bankName: '',
    accountNumber: '',
    ifsc: '',
    currencyFormat: 'INR',
    dateFormat: 'DD/MM/YYYY',
    financialYearStart: '04-01',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    const db = await getDB();
    const data = await db.get('settings', 1);
    if (data) {
      setSettings(data);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const db = await getDB();
    await db.put('settings', settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-2">Manage your company profile and application settings</p>
      </div>

      {saved && (
        <div className="mb-6 p-4 bg-success-100 border border-success-200 rounded-lg">
          <p className="font-semibold text-success-800">✓ Settings saved successfully!</p>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Company Information */}
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">Company Information</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="md:col-span-2">
              <label className="label" htmlFor="companyName">Company Name *</label>
              <input
                id="companyName"
                type="text"
                className="input-field"
                value={settings.companyName}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="label" htmlFor="address">Address</label>
              <input
                id="address"
                type="text"
                className="input-field"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="city">City</label>
              <input
                id="city"
                type="text"
                className="input-field"
                value={settings.city}
                onChange={(e) => setSettings({ ...settings, city: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="state">State</label>
              <input
                id="state"
                type="text"
                className="input-field"
                value={settings.state}
                onChange={(e) => setSettings({ ...settings, state: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="pincode">Pincode</label>
              <input
                id="pincode"
                type="text"
                className="input-field"
                value={settings.pincode}
                onChange={(e) => setSettings({ ...settings, pincode: e.target.value })}
                maxLength={6}
              />
            </div>

            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input
                id="phone"
                type="tel"
                className="input-field"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="input-field"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Tax Information */}
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">Tax Information</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="gstin">GSTIN</label>
              <input
                id="gstin"
                type="text"
                className="input-field"
                value={settings.gstin}
                onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                maxLength={15}
                placeholder="15-digit GSTIN"
              />
            </div>

            <div>
              <label className="label" htmlFor="pan">PAN</label>
              <input
                id="pan"
                type="text"
                className="input-field"
                value={settings.pan}
                onChange={(e) => setSettings({ ...settings, pan: e.target.value.toUpperCase() })}
                maxLength={10}
                placeholder="10-character PAN"
              />
            </div>
          </div>
        </div>

        {/* Banking Information */}
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">Banking Information</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="bankName">Bank Name</label>
              <input
                id="bankName"
                type="text"
                className="input-field"
                value={settings.bankName}
                onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="accountNumber">Account Number</label>
              <input
                id="accountNumber"
                type="text"
                className="input-field"
                value={settings.accountNumber}
                onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="ifsc">IFSC Code</label>
              <input
                id="ifsc"
                type="text"
                className="input-field"
                value={settings.ifsc}
                onChange={(e) => setSettings({ ...settings, ifsc: e.target.value.toUpperCase() })}
                maxLength={11}
              />
            </div>
          </div>
        </div>

        {/* Application Settings */}
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">Application Settings</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label" htmlFor="currencyFormat">Currency Format</label>
              <select
                id="currencyFormat"
                className="input-field"
                value={settings.currencyFormat}
                onChange={(e) => setSettings({ ...settings, currencyFormat: e.target.value })}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div>
              <label className="label" htmlFor="dateFormat">Date Format</label>
              <select
                id="dateFormat"
                className="input-field"
                value={settings.dateFormat}
                onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value })}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>

            <div>
              <label className="label" htmlFor="financialYearStart">Financial Year Start</label>
              <select
                id="financialYearStart"
                className="input-field"
                value={settings.financialYearStart}
                onChange={(e) => setSettings({ ...settings, financialYearStart: e.target.value })}
              >
                <option value="01-01">January 1</option>
                <option value="04-01">April 1</option>
                <option value="07-01">July 1</option>
                <option value="10-01">October 1</option>
              </select>
            </div>
          </div>
        </div>

        {/* Data Management */}
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">Data Management</h2>
          <p className="text-gray-600 mb-4">
            All data is stored locally in your browser using IndexedDB. Your data never leaves your device.
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={async () => {
                if (confirm('Are you sure you want to export all data? This will download a JSON file.')) {
                  const db = await getDB();
                  const data = {
                    accounts: await db.getAll('accounts'),
                    journalEntries: await db.getAll('journalEntries'),
                    parties: await db.getAll('parties'),
                    inventoryItems: await db.getAll('inventoryItems'),
                    warehouses: await db.getAll('warehouses'),
                    warehouseStock: await db.getAll('warehouseStock'),
                    invoices: await db.getAll('invoices'),
                    settings: await db.get('settings', 1),
                  };

                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `youreka-backup-${new Date().toISOString().split('T')[0]}.json`;
                  a.click();
                }
              }}
              className="btn-secondary"
            >
              Export Data
            </button>

            <button
              type="button"
              onClick={() => {
                if (confirm('⚠️ WARNING: This will delete ALL your data permanently. This action cannot be undone. Are you absolutely sure?')) {
                  if (confirm('This is your final warning. All accounts, transactions, invoices, and settings will be lost. Continue?')) {
                    indexedDB.deleteDatabase('youreka-accounting');
                    alert('Database cleared. Please refresh the page.');
                    window.location.reload();
                  }
                }
              }}
              className="btn-danger"
            >
              Clear All Data
            </button>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button type="submit" className="btn-success">
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
