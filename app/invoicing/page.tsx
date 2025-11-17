'use client';

import { useEffect, useState } from 'react';
import { getDB, Invoice, Party, InventoryItem, Settings, WarehouseStock } from '@/lib/db';
import { format } from 'date-fns';
import { updateAllAccountBalances } from '@/lib/accounting';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function InvoicingPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    invoiceNumber: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    partyId: 0,
    partyType: 'customer' as 'customer' | 'vendor',
    items: [
      { itemId: 0, itemName: '', hsn: '', quantity: 0, unitPrice: 0, gstRate: 18, discount: 0 },
    ],
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const db = await getDB();
    const invoiceData = await db.getAll('invoices');
    const partyData = await db.getAll('parties');
    const itemData = await db.getAll('inventoryItems');
    const settingsData = await db.get('settings', 1);

    setInvoices(invoiceData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    setParties(partyData);
    setItems(itemData);
    setSettings(settingsData || null);

    // Generate next invoice number
    if (invoiceData.length === 0) {
      setFormData(prev => ({ ...prev, invoiceNumber: 'INV-0001' }));
    } else {
      const lastInvoice = invoiceData[invoiceData.length - 1];
      const lastNumber = parseInt(lastInvoice.invoiceNumber.split('-')[1] || '0');
      setFormData(prev => ({ ...prev, invoiceNumber: `INV-${String(lastNumber + 1).padStart(4, '0')}` }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const db = await getDB();

    const party = parties.find(p => p.id === formData.partyId);
    if (!party) {
      alert('Please select a valid party');
      return;
    }

    const validItems = formData.items.filter(i => i.itemId && i.quantity > 0);
    if (validItems.length === 0) {
      alert('Please add at least one item');
      return;
    }

    // Calculate totals
    let subtotal = 0;
    let totalCGST = 0;
    let totalSGST = 0;
    let totalIGST = 0;

    const invoiceItems = validItems.map(item => {
      const itemTotal = (item.quantity * item.unitPrice) - item.discount;
      const gstAmount = (itemTotal * item.gstRate) / 100;

      subtotal += itemTotal;

      // Determine if interstate or intrastate
      const isInterstate = settings?.state !== party.state;

      if (isInterstate) {
        totalIGST += gstAmount;
      } else {
        totalCGST += gstAmount / 2;
        totalSGST += gstAmount / 2;
      }

      return item;
    });

    const total = subtotal + totalCGST + totalSGST + totalIGST;

    const invoice: Invoice = {
      invoiceNumber: formData.invoiceNumber,
      date: new Date(formData.date),
      partyId: formData.partyId,
      partyType: formData.partyType,
      partyName: party.name,
      partyAddress: `${party.address}, ${party.city}, ${party.state} - ${party.pincode}`,
      partyGstin: party.gstin,
      items: invoiceItems,
      subtotal,
      cgst: totalCGST,
      sgst: totalSGST,
      igst: totalIGST,
      total,
      createdAt: new Date(),
    };

    // Create invoice
    const invoiceId = await db.add('invoices', invoice);

    // Create journal entry
    const accounts = await db.getAll('accounts');
    const cashAccount = accounts.find(a => a.name === 'Cash');
    const receivableAccount = accounts.find(a => a.name === 'Accounts Receivable');
    const payableAccount = accounts.find(a => a.name === 'Accounts Payable');
    const salesAccount = accounts.find(a => a.name === 'Sales Revenue');
    const purchaseAccount = accounts.find(a => a.name === 'Purchase');
    const cgstAccount = accounts.find(a => a.name === 'CGST Payable');
    const sgstAccount = accounts.find(a => a.name === 'SGST Payable');
    const igstAccount = accounts.find(a => a.name === 'IGST Payable');

    const journalEntries = [];

    if (formData.partyType === 'customer') {
      // Sales invoice
      journalEntries.push({
        accountId: receivableAccount!.id!,
        accountName: receivableAccount!.name,
        debit: total,
        credit: 0,
      });
      journalEntries.push({
        accountId: salesAccount!.id!,
        accountName: salesAccount!.name,
        debit: 0,
        credit: subtotal,
      });
    } else {
      // Purchase invoice
      journalEntries.push({
        accountId: purchaseAccount!.id!,
        accountName: purchaseAccount!.name,
        debit: subtotal,
        credit: 0,
      });
      journalEntries.push({
        accountId: payableAccount!.id!,
        accountName: payableAccount!.name,
        debit: 0,
        credit: total,
      });
    }

    // Add GST entries
    if (totalCGST > 0) {
      journalEntries.push({
        accountId: cgstAccount!.id!,
        accountName: cgstAccount!.name,
        debit: formData.partyType === 'vendor' ? totalCGST : 0,
        credit: formData.partyType === 'customer' ? totalCGST : 0,
      });
    }
    if (totalSGST > 0) {
      journalEntries.push({
        accountId: sgstAccount!.id!,
        accountName: sgstAccount!.name,
        debit: formData.partyType === 'vendor' ? totalSGST : 0,
        credit: formData.partyType === 'customer' ? totalSGST : 0,
      });
    }
    if (totalIGST > 0) {
      journalEntries.push({
        accountId: igstAccount!.id!,
        accountName: igstAccount!.name,
        debit: formData.partyType === 'vendor' ? totalIGST : 0,
        credit: formData.partyType === 'customer' ? totalIGST : 0,
      });
    }

    const journalId = await db.add('journalEntries', {
      date: new Date(formData.date),
      description: `Invoice ${formData.invoiceNumber} - ${party.name}`,
      entries: journalEntries,
      createdAt: new Date(),
    });

    // Update invoice with journal entry ID
    await db.put('invoices', { ...invoice, id: invoiceId, journalEntryId: journalId as number });

    // Update inventory
    for (const item of validItems) {
      const warehouseStocks = await db.getAllFromIndex('warehouseStock', 'by-item', item.itemId);

      if (warehouseStocks.length > 0) {
        const stock = warehouseStocks[0];
        const newQuantity = formData.partyType === 'customer'
          ? stock.quantity - item.quantity
          : stock.quantity + item.quantity;

        await db.put('warehouseStock', {
          ...stock,
          quantity: Math.max(0, newQuantity),
        });
      }
    }

    await updateAllAccountBalances();

    // Reset form
    setFormData({
      invoiceNumber: `INV-${String(parseInt(formData.invoiceNumber.split('-')[1]) + 1).padStart(4, '0')}`,
      date: format(new Date(), 'yyyy-MM-dd'),
      partyId: 0,
      partyType: 'customer',
      items: [
        { itemId: 0, itemName: '', hsn: '', quantity: 0, unitPrice: 0, gstRate: 18, discount: 0 },
      ],
    });
    setShowForm(false);
    loadData();
  }

  function updateInvoiceItem(index: number, field: string, value: any) {
    const newItems = [...formData.items];

    if (field === 'itemId') {
      const item = items.find(i => i.id === parseInt(value));
      if (item) {
        newItems[index] = {
          ...newItems[index],
          itemId: item.id!,
          itemName: item.name,
          hsn: item.hsn,
          unitPrice: item.unitPrice,
          gstRate: item.gstRate,
        };
      }
    } else {
      newItems[index] = { ...newItems[index], [field]: value };
    }

    setFormData({ ...formData, items: newItems });
  }

  function addInvoiceItem() {
    setFormData({
      ...formData,
      items: [...formData.items, { itemId: 0, itemName: '', hsn: '', quantity: 0, unitPrice: 0, gstRate: 18, discount: 0 }],
    });
  }

  function removeInvoiceItem(index: number) {
    if (formData.items.length > 1) {
      const newItems = formData.items.filter((_, i) => i !== index);
      setFormData({ ...formData, items: newItems });
    }
  }

  async function generatePDF(invoice: Invoice) {
    const doc = new jsPDF();

    // Header
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('INVOICE', 105, 20, { align: 'center' });

    // Company details
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(settings?.companyName || 'Your Company', 14, 35);
    doc.setFont('helvetica', 'normal');
    doc.text(settings?.address || '', 14, 40);
    doc.text(`${settings?.city || ''}, ${settings?.state || ''} - ${settings?.pincode || ''}`, 14, 45);
    doc.text(`GSTIN: ${settings?.gstin || ''}`, 14, 50);
    doc.text(`Phone: ${settings?.phone || ''}`, 14, 55);

    // Invoice details
    doc.setFont('helvetica', 'bold');
    doc.text(`Invoice No: ${invoice.invoiceNumber}`, 140, 35);
    doc.setFont('helvetica', 'normal');
    doc.text(`Date: ${format(new Date(invoice.date), 'dd/MM/yyyy')}`, 140, 40);

    // Party details
    doc.setFont('helvetica', 'bold');
    doc.text('Bill To:', 14, 65);
    doc.setFont('helvetica', 'normal');
    doc.text(invoice.partyName, 14, 70);
    doc.text(invoice.partyAddress, 14, 75);
    if (invoice.partyGstin) {
      doc.text(`GSTIN: ${invoice.partyGstin}`, 14, 80);
    }

    // Items table
    const tableData = invoice.items.map(item => {
      const itemTotal = (item.quantity * item.unitPrice) - item.discount;
      const gstAmount = (itemTotal * item.gstRate) / 100;
      return [
        item.itemName,
        item.hsn,
        item.quantity.toString(),
        `₹${item.unitPrice.toFixed(2)}`,
        `₹${item.discount.toFixed(2)}`,
        `${item.gstRate}%`,
        `₹${itemTotal.toFixed(2)}`,
        `₹${gstAmount.toFixed(2)}`,
        `₹${(itemTotal + gstAmount).toFixed(2)}`,
      ];
    });

    autoTable(doc, {
      startY: 90,
      head: [['Item', 'HSN', 'Qty', 'Rate', 'Discount', 'GST', 'Taxable', 'GST Amt', 'Total']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [33, 150, 243] },
    });

    // Totals
    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFont('helvetica', 'bold');
    doc.text(`Subtotal: ₹${invoice.subtotal.toFixed(2)}`, 140, finalY);

    if (invoice.cgst > 0) {
      doc.text(`CGST: ₹${invoice.cgst.toFixed(2)}`, 140, finalY + 5);
      doc.text(`SGST: ₹${invoice.sgst.toFixed(2)}`, 140, finalY + 10);
    }
    if (invoice.igst > 0) {
      doc.text(`IGST: ₹${invoice.igst.toFixed(2)}`, 140, finalY + 5);
    }

    doc.setFontSize(12);
    doc.text(`TOTAL: ₹${invoice.total.toFixed(2)}`, 140, invoice.cgst > 0 ? finalY + 20 : finalY + 15);

    // Footer
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.text('Generated by YOUREKA by QUAZENTA', 105, 280, { align: 'center' });

    doc.save(`${invoice.invoiceNumber}.pdf`);
  }

  const filteredInvoices = invoices.filter(inv =>
    inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.partyName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredParties = parties.filter(p => p.type === formData.partyType);

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Invoicing</h1>
          <p className="text-gray-600 mt-2">Create and manage invoices</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? 'Cancel' : '+ New Invoice'}
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="card mb-8">
          <h2 className="text-xl font-bold mb-4">New Invoice</h2>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="invoiceNumber">Invoice Number</label>
                <input
                  id="invoiceNumber"
                  type="text"
                  className="input-field"
                  value={formData.invoiceNumber}
                  onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="invoiceDate">Date</label>
                <input
                  id="invoiceDate"
                  type="date"
                  className="input-field"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Type</label>
                <div className="flex gap-4 items-center h-10">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="partyType"
                      value="customer"
                      checked={formData.partyType === 'customer'}
                      onChange={(e) => setFormData({ ...formData, partyType: 'customer', partyId: 0 })}
                      className="mr-2"
                    />
                    Sales
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="partyType"
                      value="vendor"
                      checked={formData.partyType === 'vendor'}
                      onChange={(e) => setFormData({ ...formData, partyType: 'vendor', partyId: 0 })}
                      className="mr-2"
                    />
                    Purchase
                  </label>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <label className="label" htmlFor="party">
                {formData.partyType === 'customer' ? 'Customer' : 'Vendor'}
              </label>
              <select
                id="party"
                className="input-field"
                value={formData.partyId}
                onChange={(e) => setFormData({ ...formData, partyId: parseInt(e.target.value) })}
                required
              >
                <option value={0}>Select {formData.partyType === 'customer' ? 'Customer' : 'Vendor'}</option>
                {filteredParties.map(party => (
                  <option key={party.id} value={party.id}>
                    {party.name} - {party.city}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <h3 className="font-semibold mb-2">Items</h3>
              <div className="space-y-3">
                {formData.items.map((item, index) => (
                  <div key={index} className="grid grid-cols-1 md:grid-cols-7 gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className="md:col-span-2">
                      <label className="label text-xs">Item</label>
                      <select
                        className="input-field"
                        value={item.itemId}
                        onChange={(e) => updateInvoiceItem(index, 'itemId', e.target.value)}
                      >
                        <option value={0}>Select Item</option>
                        {items.map(i => (
                          <option key={i.id} value={i.id}>
                            {i.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Quantity</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.quantity || ''}
                        onChange={(e) => updateInvoiceItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <label className="label text-xs">Price</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.unitPrice || ''}
                        onChange={(e) => updateInvoiceItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <label className="label text-xs">Discount</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input-field"
                        value={item.discount || ''}
                        onChange={(e) => updateInvoiceItem(index, 'discount', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <label className="label text-xs">GST %</label>
                      <select
                        className="input-field"
                        value={item.gstRate}
                        onChange={(e) => updateInvoiceItem(index, 'gstRate', parseFloat(e.target.value))}
                      >
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={12}>12%</option>
                        <option value={18}>18%</option>
                        <option value={28}>28%</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => removeInvoiceItem(index)}
                        className="btn-danger w-full"
                        disabled={formData.items.length <= 1}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" onClick={addInvoiceItem} className="btn-secondary mt-3">
                + Add Item
              </button>
            </div>

            <div className="flex gap-3">
              <button type="submit" className="btn-success">
                Create Invoice
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="card mb-6">
        <input
          type="text"
          className="input-field"
          placeholder="Search by invoice number or party name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Search invoices"
        />
      </div>

      {/* Invoice List */}
      <div className="card">
        <h2 className="text-xl font-bold mb-4">Invoices ({filteredInvoices.length})</h2>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice No.</th>
                <th>Date</th>
                <th>Party</th>
                <th>Type</th>
                <th className="text-right">Subtotal</th>
                <th className="text-right">GST</th>
                <th className="text-right">Total</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-gray-400">
                    No invoices found. Create your first invoice to get started.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="font-medium">{invoice.invoiceNumber}</td>
                    <td>{format(new Date(invoice.date), 'dd/MM/yyyy')}</td>
                    <td>{invoice.partyName}</td>
                    <td>
                      <span
                        className={`px-2 py-1 rounded text-xs font-semibold ${
                          invoice.partyType === 'customer'
                            ? 'bg-success-100 text-success-800'
                            : 'bg-primary-100 text-primary-800'
                        }`}
                      >
                        {invoice.partyType === 'customer' ? 'Sales' : 'Purchase'}
                      </span>
                    </td>
                    <td className="text-right">₹{invoice.subtotal.toFixed(2)}</td>
                    <td className="text-right">
                      ₹{(invoice.cgst + invoice.sgst + invoice.igst).toFixed(2)}
                    </td>
                    <td className="text-right font-semibold">₹{invoice.total.toFixed(2)}</td>
                    <td>
                      <button
                        onClick={() => generatePDF(invoice)}
                        className="text-primary-600 hover:text-primary-800 font-medium text-sm"
                      >
                        Download PDF
                      </button>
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
