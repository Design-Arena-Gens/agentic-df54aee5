'use client';

import { useEffect, useState } from 'react';
import { getDB, JournalEntry, Invoice } from '@/lib/db';
import { getProfitLoss } from '@/lib/accounting';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';

const COLORS = ['#2196f3', '#4caf50', '#ff9800', '#f44336', '#9c27b0', '#00bcd4'];

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    invoiceCount: 0,
    transactionCount: 0,
  });
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [expenseBreakdown, setExpenseBreakdown] = useState<any[]>([]);
  const [monthlyTrend, setMonthlyTrend] = useState<any[]>([]);

  useEffect(() => {
    initializeAndLoadData();
  }, []);

  async function initializeAndLoadData() {
    try {
      const { initializeDefaultData } = await import('@/lib/db');
      await initializeDefaultData();
      await loadDashboardData();
    } catch (error) {
      console.error('Error initializing data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboardData() {
    const db = await getDB();

    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 3, 1); // April 1st
    const yearEnd = now;

    // Get P&L data
    const plData = await getProfitLoss(yearStart, yearEnd);

    // Get invoice count
    const invoices = await db.getAll('invoices');
    const yearInvoices = invoices.filter(
      inv => new Date(inv.date) >= yearStart && new Date(inv.date) <= yearEnd
    );

    // Get transaction count
    const journals = await db.getAll('journalEntries');
    const yearJournals = journals.filter(
      j => new Date(j.date) >= yearStart && new Date(j.date) <= yearEnd
    );

    setStats({
      totalRevenue: plData.revenue,
      totalExpenses: plData.expenses,
      netProfit: plData.profit,
      invoiceCount: yearInvoices.length,
      transactionCount: yearJournals.length,
    });

    // Prepare revenue data by account
    const revenueAccounts = plData.revenueAccounts
      .filter(a => a.amount > 0)
      .map(a => ({
        name: a.name,
        amount: a.amount,
      }));
    setRevenueData(revenueAccounts);

    // Prepare expense breakdown
    const expenseAccounts = plData.expenseAccounts
      .filter(a => a.amount > 0)
      .map(a => ({
        name: a.name,
        value: a.amount,
      }));
    setExpenseBreakdown(expenseAccounts);

    // Prepare monthly trend
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const monthDate = subMonths(now, i);
      const monthStart = startOfMonth(monthDate);
      const monthEnd = endOfMonth(monthDate);

      const monthPL = await getProfitLoss(monthStart, monthEnd);

      monthlyData.push({
        month: format(monthDate, 'MMM yyyy'),
        revenue: monthPL.revenue,
        expenses: monthPL.expenses,
        profit: monthPL.profit,
      });
    }
    setMonthlyTrend(monthlyData);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl text-gray-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Financial Overview - Current Year</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="card bg-gradient-to-br from-primary-500 to-primary-700 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm opacity-90">Total Revenue</p>
              <p className="text-3xl font-bold mt-2">
                ₹{stats.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div className="text-4xl opacity-80">📈</div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-danger-500 to-danger-700 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm opacity-90">Total Expenses</p>
              <p className="text-3xl font-bold mt-2">
                ₹{stats.totalExpenses.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div className="text-4xl opacity-80">📉</div>
          </div>
        </div>

        <div className={`card ${stats.netProfit >= 0 ? 'bg-gradient-to-br from-success-500 to-success-700' : 'bg-gradient-to-br from-danger-500 to-danger-700'} text-white`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm opacity-90">Net Profit</p>
              <p className="text-3xl font-bold mt-2">
                ₹{stats.netProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div className="text-4xl opacity-80">{stats.netProfit >= 0 ? '💰' : '⚠️'}</div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-primary-400 to-primary-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm opacity-90">Transactions</p>
              <p className="text-3xl font-bold mt-2">{stats.transactionCount}</p>
              <p className="text-xs opacity-90 mt-1">{stats.invoiceCount} Invoices</p>
            </div>
            <div className="text-4xl opacity-80">📝</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Monthly Trend */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Monthly Trend</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value: any) => `₹${value.toLocaleString('en-IN')}`} />
              <Legend />
              <Line type="monotone" dataKey="revenue" stroke="#2196f3" strokeWidth={2} name="Revenue" />
              <Line type="monotone" dataKey="expenses" stroke="#f44336" strokeWidth={2} name="Expenses" />
              <Line type="monotone" dataKey="profit" stroke="#4caf50" strokeWidth={2} name="Profit" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Revenue by Account */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Revenue by Account</h2>
          {revenueData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value: any) => `₹${value.toLocaleString('en-IN')}`} />
                <Bar dataKey="amount" fill="#2196f3" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-400">
              No revenue data available
            </div>
          )}
        </div>

        {/* Expense Breakdown */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Expense Breakdown</h2>
          {expenseBreakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={expenseBreakdown}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {expenseBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => `₹${value.toLocaleString('en-IN')}`} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-400">
              No expense data available
            </div>
          )}
        </div>

        {/* Quick Stats */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <a href="/journal" className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
              <div className="flex items-center">
                <span className="text-2xl mr-3">📝</span>
                <div>
                  <p className="font-semibold">Record Transaction</p>
                  <p className="text-sm text-gray-600">Add a new journal entry</p>
                </div>
              </div>
            </a>
            <a href="/invoicing" className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
              <div className="flex items-center">
                <span className="text-2xl mr-3">🧾</span>
                <div>
                  <p className="font-semibold">Create Invoice</p>
                  <p className="text-sm text-gray-600">Generate a new invoice</p>
                </div>
              </div>
            </a>
            <a href="/reports" className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
              <div className="flex items-center">
                <span className="text-2xl mr-3">📈</span>
                <div>
                  <p className="font-semibold">View Reports</p>
                  <p className="text-sm text-gray-600">Generate financial reports</p>
                </div>
              </div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
