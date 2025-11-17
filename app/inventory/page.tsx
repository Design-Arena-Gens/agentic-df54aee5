'use client';

import { useEffect, useState } from 'react';
import { getDB, InventoryItem, Warehouse, WarehouseStock } from '@/lib/db';

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stocks, setStocks] = useState<WarehouseStock[]>([]);
  const [showItemForm, setShowItemForm] = useState(false);
  const [showStockForm, setShowStockForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState<number>(0);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);

  const [itemFormData, setItemFormData] = useState<Partial<InventoryItem>>({
    sku: '',
    name: '',
    description: '',
    unitPrice: 0,
    hsn: '',
    gstRate: 18,
    unit: 'PCS',
  });

  const [stockFormData, setStockFormData] = useState({
    itemId: 0,
    warehouseId: 0,
    quantity: 0,
    reorderPoint: 10,
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const db = await getDB();
    const itemData = await db.getAll('inventoryItems');
    const warehouseData = await db.getAll('warehouses');
    const stockData = await db.getAll('warehouseStock');

    setItems(itemData);
    setWarehouses(warehouseData);
    setStocks(stockData);

    if (warehouseData.length > 0 && selectedWarehouse === 0) {
      setSelectedWarehouse(warehouseData[0].id!);
    }
  }

  async function handleItemSubmit(e: React.FormEvent) {
    e.preventDefault();
    const db = await getDB();

    const item: InventoryItem = {
      ...itemFormData as InventoryItem,
      createdAt: new Date(),
    };

    if (editingItemId) {
      await db.put('inventoryItems', { ...item, id: editingItemId });
      setEditingItemId(null);
    } else {
      await db.add('inventoryItems', item);
    }

    resetItemForm();
    loadData();
  }

  async function handleStockSubmit(e: React.FormEvent) {
    e.preventDefault();
    const db = await getDB();

    // Check if stock entry exists
    const existingStocks = await db.getAllFromIndex(
      'warehouseStock',
      'by-item',
      stockFormData.itemId
    );

    const existingStock = existingStocks.find(
      s => s.warehouseId === stockFormData.warehouseId
    );

    if (existingStock) {
      await db.put('warehouseStock', {
        ...existingStock,
        quantity: existingStock.quantity + stockFormData.quantity,
        reorderPoint: stockFormData.reorderPoint,
      });
    } else {
      await db.add('warehouseStock', stockFormData);
    }

    resetStockForm();
    loadData();
  }

  function resetItemForm() {
    setItemFormData({
      sku: '',
      name: '',
      description: '',
      unitPrice: 0,
      hsn: '',
      gstRate: 18,
      unit: 'PCS',
    });
    setShowItemForm(false);
    setEditingItemId(null);
  }

  function resetStockForm() {
    setStockFormData({
      itemId: 0,
      warehouseId: warehouses[0]?.id || 0,
      quantity: 0,
      reorderPoint: 10,
    });
    setShowStockForm(false);
  }

  async function handleEditItem(item: InventoryItem) {
    setItemFormData(item);
    setEditingItemId(item.id!);
    setShowItemForm(true);
  }

  async function handleDeleteItem(id: number) {
    if (confirm('Are you sure you want to delete this item?')) {
      const db = await getDB();
      await db.delete('inventoryItems', id);
      loadData();
    }
  }

  function getItemStock(itemId: number, warehouseId: number): number {
    const stock = stocks.find(
      s => s.itemId === itemId && s.warehouseId === warehouseId
    );
    return stock?.quantity || 0;
  }

  function getTotalItemStock(itemId: number): number {
    return stocks
      .filter(s => s.itemId === itemId)
      .reduce((sum, s) => sum + s.quantity, 0);
  }

  function isLowStock(itemId: number, warehouseId: number): boolean {
    const stock = stocks.find(
      s => s.itemId === itemId && s.warehouseId === warehouseId
    );
    if (!stock) return false;
    return stock.quantity <= stock.reorderPoint;
  }

  const filteredItems = items.filter(
    item =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Inventory Management</h1>
          <p className="text-gray-600 mt-2">Track and manage inventory across warehouses</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => setShowStockForm(!showStockForm)} className="btn-secondary">
            {showStockForm ? 'Cancel' : '+ Add Stock'}
          </button>
          <button onClick={() => setShowItemForm(!showItemForm)} className="btn-primary">
            {showItemForm ? 'Cancel' : '+ New Item'}
          </button>
        </div>
      </div>

      {/* Item Form */}
      {showItemForm && (
        <div className="card mb-8">
          <h2 className="text-xl font-bold mb-4">
            {editingItemId ? 'Edit Item' : 'New Inventory Item'}
          </h2>

          <form onSubmit={handleItemSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="sku">SKU *</label>
                <input
                  id="sku"
                  type="text"
                  className="input-field"
                  value={itemFormData.sku}
                  onChange={(e) => setItemFormData({ ...itemFormData, sku: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="name">Name *</label>
                <input
                  id="name"
                  type="text"
                  className="input-field"
                  value={itemFormData.name}
                  onChange={(e) => setItemFormData({ ...itemFormData, name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="label" htmlFor="description">Description</label>
              <textarea
                id="description"
                className="input-field"
                rows={3}
                value={itemFormData.description}
                onChange={(e) => setItemFormData({ ...itemFormData, description: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="unitPrice">Unit Price (₹) *</label>
                <input
                  id="unitPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  className="input-field"
                  value={itemFormData.unitPrice}
                  onChange={(e) => setItemFormData({ ...itemFormData, unitPrice: parseFloat(e.target.value) || 0 })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="hsn">HSN Code</label>
                <input
                  id="hsn"
                  type="text"
                  className="input-field"
                  value={itemFormData.hsn}
                  onChange={(e) => setItemFormData({ ...itemFormData, hsn: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="gstRate">GST Rate (%)</label>
                <select
                  id="gstRate"
                  className="input-field"
                  value={itemFormData.gstRate}
                  onChange={(e) => setItemFormData({ ...itemFormData, gstRate: parseFloat(e.target.value) })}
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                  <option value={28}>28%</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="unit">Unit</label>
                <select
                  id="unit"
                  className="input-field"
                  value={itemFormData.unit}
                  onChange={(e) => setItemFormData({ ...itemFormData, unit: e.target.value })}
                >
                  <option value="PCS">PCS</option>
                  <option value="KG">KG</option>
                  <option value="LITER">LITER</option>
                  <option value="BOX">BOX</option>
                  <option value="SET">SET</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3">
              <button type="submit" className="btn-success">
                {editingItemId ? 'Update' : 'Save'}
              </button>
              <button type="button" onClick={resetItemForm} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Form */}
      {showStockForm && (
        <div className="card mb-8">
          <h2 className="text-xl font-bold mb-4">Add Stock</h2>

          <form onSubmit={handleStockSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="label" htmlFor="stockItem">Item *</label>
                <select
                  id="stockItem"
                  className="input-field"
                  value={stockFormData.itemId}
                  onChange={(e) => setStockFormData({ ...stockFormData, itemId: parseInt(e.target.value) })}
                  required
                >
                  <option value={0}>Select Item</option>
                  {items.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="stockWarehouse">Warehouse *</label>
                <select
                  id="stockWarehouse"
                  className="input-field"
                  value={stockFormData.warehouseId}
                  onChange={(e) => setStockFormData({ ...stockFormData, warehouseId: parseInt(e.target.value) })}
                  required
                >
                  <option value={0}>Select Warehouse</option>
                  {warehouses.map(wh => (
                    <option key={wh.id} value={wh.id}>
                      {wh.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="quantity">Quantity *</label>
                <input
                  id="quantity"
                  type="number"
                  min="0"
                  className="input-field"
                  value={stockFormData.quantity}
                  onChange={(e) => setStockFormData({ ...stockFormData, quantity: parseInt(e.target.value) || 0 })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="reorderPoint">Reorder Point</label>
                <input
                  id="reorderPoint"
                  type="number"
                  min="0"
                  className="input-field"
                  value={stockFormData.reorderPoint}
                  onChange={(e) => setStockFormData({ ...stockFormData, reorderPoint: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button type="submit" className="btn-success">
                Add Stock
              </button>
              <button type="button" onClick={resetStockForm} className="btn-secondary">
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
              placeholder="Search by name, SKU, or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search inventory items"
            />
          </div>
          <div>
            <select
              className="input-field"
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(parseInt(e.target.value))}
              aria-label="Select warehouse"
            >
              <option value={0}>All Warehouses</option>
              {warehouses.map(wh => (
                <option key={wh.id} value={wh.id}>
                  {wh.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Inventory List */}
      <div className="card">
        <h2 className="text-xl font-bold mb-4">Inventory Items ({filteredItems.length})</h2>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name</th>
                <th>Description</th>
                <th>Unit Price</th>
                <th>HSN</th>
                <th>GST</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-gray-400">
                    No inventory items found. Add your first item to get started.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const stock = selectedWarehouse === 0
                    ? getTotalItemStock(item.id!)
                    : getItemStock(item.id!, selectedWarehouse);
                  const lowStock = selectedWarehouse !== 0 && isLowStock(item.id!, selectedWarehouse);

                  return (
                    <tr key={item.id}>
                      <td className="font-medium">{item.sku}</td>
                      <td>{item.name}</td>
                      <td className="text-sm text-gray-600">{item.description || '-'}</td>
                      <td>₹{item.unitPrice.toFixed(2)}</td>
                      <td className="text-sm">{item.hsn || '-'}</td>
                      <td>{item.gstRate}%</td>
                      <td>
                        <span
                          className={`px-2 py-1 rounded text-sm font-semibold ${
                            lowStock
                              ? 'bg-danger-100 text-danger-800'
                              : stock === 0
                              ? 'bg-gray-100 text-gray-800'
                              : 'bg-success-100 text-success-800'
                          }`}
                        >
                          {stock} {item.unit}
                          {lowStock && ' ⚠️'}
                        </span>
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditItem(item)}
                            className="text-primary-600 hover:text-primary-800 font-medium text-sm"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id!)}
                            className="text-danger-600 hover:text-danger-800 font-medium text-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
