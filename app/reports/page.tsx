'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { getProfitLoss, getBalanceSheet, getTrialBalance, getLedger } from '@/lib/accounting';
import { getDB, Account } from '@/lib/db';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

type ReportType = 'pl' | 'bs' | 'tb' | 'ledger';

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>('pl');
  const [startDate, setStartDate] = useState(format(new Date(new Date().getFullYear(), 3, 1), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedAccount, setSelectedAccount] = useState<number>(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    const db = await getDB();
    const accountData = await db.getAll('accounts');
    setAccounts(accountData);
    if (accountData.length > 0) {
      setSelectedAccount(accountData[0].id!);
    }
  }

  async function generateReport() {
    setLoading(true);
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);

      switch (reportType) {
        case 'pl':
          const plData = await getProfitLoss(start, end);
          setReportData(plData);
          break;
        case 'bs':
          const bsData = await getBalanceSheet(end);
          setReportData(bsData);
          break;
        case 'tb':
          const tbData = await getTrialBalance(end);
          setReportData(tbData);
          break;
        case 'ledger':
          const ledgerData = await getLedger(selectedAccount, start, end);
          setReportData(ledgerData);
          break;
      }
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setLoading(false);
    }
  }

  function downloadPDF() {
    if (!reportData) return;

    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');

    switch (reportType) {
      case 'pl':
        doc.text('Profit & Loss Statement', 14, 20);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Period: ${format(new Date(startDate), 'dd/MM/yyyy')} to ${format(new Date(endDate), 'dd/MM/yyyy')}`, 14, 28);

        autoTable(doc, {
          startY: 35,
          head: [['Account', 'Amount']],
          body: [
            ...reportData.revenueAccounts.map((acc: any) => [acc.name, `₹${acc.amount.toFixed(2)}`]),
            [{ content: 'Total Revenue', styles: { fontStyle: 'bold' } }, { content: `₹${reportData.revenue.toFixed(2)}`, styles: { fontStyle: 'bold' } }],
            ['', ''],
            ...reportData.expenseAccounts.map((acc: any) => [acc.name, `₹${acc.amount.toFixed(2)}`]),
            [{ content: 'Total Expenses', styles: { fontStyle: 'bold' } }, { content: `₹${reportData.expenses.toFixed(2)}`, styles: { fontStyle: 'bold' } }],
            ['', ''],
            [
              { content: reportData.profit >= 0 ? 'Net Profit' : 'Net Loss', styles: { fontStyle: 'bold', fillColor: reportData.profit >= 0 ? [76, 175, 80] : [244, 67, 54] } },
              { content: `₹${Math.abs(reportData.profit).toFixed(2)}`, styles: { fontStyle: 'bold', fillColor: reportData.profit >= 0 ? [76, 175, 80] : [244, 67, 54] } }
            ],
          ],
          theme: 'grid',
        });
        break;

      case 'bs':
        doc.text('Balance Sheet', 14, 20);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`As of: ${format(new Date(endDate), 'dd/MM/yyyy')}`, 14, 28);

        autoTable(doc, {
          startY: 35,
          head: [['Assets', 'Amount', 'Liabilities & Equity', 'Amount']],
          body: [
            ...reportData.assets.map((asset: any, idx: number) => {
              const liability = reportData.liabilities[idx] || { name: '', balance: 0 };
              return [
                asset.name,
                `₹${asset.balance.toFixed(2)}`,
                liability.name,
                liability.name ? `₹${liability.balance.toFixed(2)}` : '',
              ];
            }),
            ...reportData.equity.map((eq: any, idx: number) => {
              const assetIdx = reportData.assets.length + idx;
              return [
                '',
                '',
                eq.name,
                `₹${eq.balance.toFixed(2)}`,
              ];
            }),
            [
              { content: 'Total Assets', styles: { fontStyle: 'bold' } },
              { content: `₹${reportData.totalAssets.toFixed(2)}`, styles: { fontStyle: 'bold' } },
              { content: 'Total Liabilities & Equity', styles: { fontStyle: 'bold' } },
              { content: `₹${(reportData.totalLiabilities + reportData.totalEquity).toFixed(2)}`, styles: { fontStyle: 'bold' } },
            ],
          ],
          theme: 'grid',
        });
        break;

      case 'tb':
        doc.text('Trial Balance', 14, 20);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`As of: ${format(new Date(endDate), 'dd/MM/yyyy')}`, 14, 28);

        autoTable(doc, {
          startY: 35,
          head: [['Account', 'Debit', 'Credit']],
          body: [
            ...reportData.balances.map((bal: any) => [
              bal.account,
              bal.debit > 0 ? `₹${bal.debit.toFixed(2)}` : '-',
              bal.credit > 0 ? `₹${bal.credit.toFixed(2)}` : '-',
            ]),
            [
              { content: 'Total', styles: { fontStyle: 'bold' } },
              { content: `₹${reportData.totalDebits.toFixed(2)}`, styles: { fontStyle: 'bold' } },
              { content: `₹${reportData.totalCredits.toFixed(2)}`, styles: { fontStyle: 'bold' } },
            ],
          ],
          theme: 'grid',
        });
        break;

      case 'ledger':
        doc.text(`Ledger - ${reportData.account?.name || 'Account'}`, 14, 20);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Period: ${format(new Date(startDate), 'dd/MM/yyyy')} to ${format(new Date(endDate), 'dd/MM/yyyy')}`, 14, 28);

        autoTable(doc, {
          startY: 35,
          head: [['Date', 'Description', 'Debit', 'Credit', 'Balance']],
          body: [
            ...reportData.transactions.map((txn: any) => [
              format(new Date(txn.date), 'dd/MM/yyyy'),
              txn.description,
              txn.debit > 0 ? `₹${txn.debit.toFixed(2)}` : '-',
              txn.credit > 0 ? `₹${txn.credit.toFixed(2)}` : '-',
              `₹${txn.balance.toFixed(2)}`,
            ]),
            [
              { content: 'Closing Balance', colSpan: 4, styles: { fontStyle: 'bold' } },
              { content: `₹${reportData.closingBalance.toFixed(2)}`, styles: { fontStyle: 'bold' } },
            ],
          ],
          theme: 'grid',
        });
        break;
    }

    doc.save(`${reportType.toUpperCase()}_${format(new Date(), 'yyyyMMdd')}.pdf`);
  }

  function downloadCSV() {
    if (!reportData) return;

    let csv = '';

    switch (reportType) {
      case 'pl':
        csv = 'Account,Amount\n';
        csv += 'REVENUE\n';
        reportData.revenueAccounts.forEach((acc: any) => {
          csv += `${acc.name},${acc.amount.toFixed(2)}\n`;
        });
        csv += `Total Revenue,${reportData.revenue.toFixed(2)}\n\n`;
        csv += 'EXPENSES\n';
        reportData.expenseAccounts.forEach((acc: any) => {
          csv += `${acc.name},${acc.amount.toFixed(2)}\n`;
        });
        csv += `Total Expenses,${reportData.expenses.toFixed(2)}\n\n`;
        csv += `${reportData.profit >= 0 ? 'Net Profit' : 'Net Loss'},${Math.abs(reportData.profit).toFixed(2)}\n`;
        break;

      case 'bs':
        csv = 'Assets,Amount,Liabilities & Equity,Amount\n';
        const maxLength = Math.max(reportData.assets.length, reportData.liabilities.length + reportData.equity.length);
        for (let i = 0; i < maxLength; i++) {
          const asset = reportData.assets[i];
          const liability = [...reportData.liabilities, ...reportData.equity][i];
          csv += `${asset ? asset.name : ''},${asset ? asset.balance.toFixed(2) : ''},${liability ? liability.name : ''},${liability ? liability.balance.toFixed(2) : ''}\n`;
        }
        csv += `Total Assets,${reportData.totalAssets.toFixed(2)},Total Liabilities & Equity,${(reportData.totalLiabilities + reportData.totalEquity).toFixed(2)}\n`;
        break;

      case 'tb':
        csv = 'Account,Debit,Credit\n';
        reportData.balances.forEach((bal: any) => {
          csv += `${bal.account},${bal.debit.toFixed(2)},${bal.credit.toFixed(2)}\n`;
        });
        csv += `Total,${reportData.totalDebits.toFixed(2)},${reportData.totalCredits.toFixed(2)}\n`;
        break;

      case 'ledger':
        csv = 'Date,Description,Debit,Credit,Balance\n';
        reportData.transactions.forEach((txn: any) => {
          csv += `${format(new Date(txn.date), 'dd/MM/yyyy')},${txn.description},${txn.debit.toFixed(2)},${txn.credit.toFixed(2)},${txn.balance.toFixed(2)}\n`;
        });
        break;
    }

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType.toUpperCase()}_${format(new Date(), 'yyyyMMdd')}.csv`;
    a.click();
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
        <p className="text-gray-600 mt-2">Generate and download financial reports</p>
      </div>

      {/* Report Selection */}
      <div className="card mb-6">
        <h2 className="text-xl font-bold mb-4">Report Configuration</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="label">Report Type</label>
            <select
              className="input-field"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
            >
              <option value="pl">Profit & Loss</option>
              <option value="bs">Balance Sheet</option>
              <option value="tb">Trial Balance</option>
              <option value="ledger">Ledger</option>
            </select>
          </div>

          {reportType !== 'bs' && reportType !== 'tb' && (
            <div>
              <label className="label" htmlFor="startDate">Start Date</label>
              <input
                id="startDate"
                type="date"
                className="input-field"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="label" htmlFor="endDate">
              {reportType === 'bs' || reportType === 'tb' ? 'As of Date' : 'End Date'}
            </label>
            <input
              id="endDate"
              type="date"
              className="input-field"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          {reportType === 'ledger' && (
            <div>
              <label className="label" htmlFor="account">Account</label>
              <select
                id="account"
                className="input-field"
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(parseInt(e.target.value))}
              >
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button
          onClick={generateReport}
          disabled={loading}
          className="btn-primary"
        >
          {loading ? 'Generating...' : 'Generate Report'}
        </button>
      </div>

      {/* Report Display */}
      {reportData && (
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">
              {reportType === 'pl' && 'Profit & Loss Statement'}
              {reportType === 'bs' && 'Balance Sheet'}
              {reportType === 'tb' && 'Trial Balance'}
              {reportType === 'ledger' && `Ledger - ${reportData.account?.name}`}
            </h2>
            <div className="flex gap-2">
              <button onClick={downloadPDF} className="btn-secondary">
                Download PDF
              </button>
              <button onClick={downloadCSV} className="btn-secondary">
                Download CSV
              </button>
            </div>
          </div>

          <div className="text-sm text-gray-600 mb-4">
            {reportType === 'bs' || reportType === 'tb'
              ? `As of: ${format(new Date(endDate), 'dd/MM/yyyy')}`
              : `Period: ${format(new Date(startDate), 'dd/MM/yyyy')} to ${format(new Date(endDate), 'dd/MM/yyyy')}`}
          </div>

          {/* Profit & Loss */}
          {reportType === 'pl' && (
            <div>
              <div className="mb-6">
                <h3 className="font-bold text-lg mb-2 text-success-700">Revenue</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.revenueAccounts.map((acc: any) => (
                      <tr key={acc.id}>
                        <td>{acc.name}</td>
                        <td className="text-right">₹{acc.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-success-50">
                      <td>Total Revenue</td>
                      <td className="text-right">₹{reportData.revenue.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mb-6">
                <h3 className="font-bold text-lg mb-2 text-danger-700">Expenses</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.expenseAccounts.map((acc: any) => (
                      <tr key={acc.id}>
                        <td>{acc.name}</td>
                        <td className="text-right">₹{acc.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-danger-50">
                      <td>Total Expenses</td>
                      <td className="text-right">₹{reportData.expenses.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className={`p-4 rounded-lg ${reportData.profit >= 0 ? 'bg-success-100' : 'bg-danger-100'}`}>
                <div className="flex justify-between items-center">
                  <span className="text-xl font-bold">
                    {reportData.profit >= 0 ? 'Net Profit' : 'Net Loss'}
                  </span>
                  <span className="text-2xl font-bold">
                    ₹{Math.abs(reportData.profit).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Balance Sheet */}
          {reportType === 'bs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-bold text-lg mb-2 text-primary-700">Assets</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.assets.map((asset: any) => (
                      <tr key={asset.id}>
                        <td>{asset.name}</td>
                        <td className="text-right">₹{asset.balance.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-primary-50">
                      <td>Total Assets</td>
                      <td className="text-right">₹{reportData.totalAssets.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="font-bold text-lg mb-2 text-danger-700">Liabilities & Equity</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.liabilities.map((liability: any) => (
                      <tr key={liability.id}>
                        <td>{liability.name}</td>
                        <td className="text-right">₹{liability.balance.toFixed(2)}</td>
                      </tr>
                    ))}
                    {reportData.equity.map((eq: any) => (
                      <tr key={eq.id}>
                        <td>{eq.name}</td>
                        <td className="text-right">₹{eq.balance.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-danger-50">
                      <td>Total Liabilities & Equity</td>
                      <td className="text-right">
                        ₹{(reportData.totalLiabilities + reportData.totalEquity).toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Trial Balance */}
          {reportType === 'tb' && (
            <div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th className="text-right">Debit</th>
                    <th className="text-right">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.balances.map((bal: any, idx: number) => (
                    <tr key={idx}>
                      <td>{bal.account}</td>
                      <td className="text-right">
                        {bal.debit > 0 ? `₹${bal.debit.toFixed(2)}` : '-'}
                      </td>
                      <td className="text-right">
                        {bal.credit > 0 ? `₹${bal.credit.toFixed(2)}` : '-'}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-gray-100">
                    <td>Total</td>
                    <td className="text-right">₹{reportData.totalDebits.toFixed(2)}</td>
                    <td className="text-right">₹{reportData.totalCredits.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>

              {Math.abs(reportData.totalDebits - reportData.totalCredits) > 0.01 && (
                <div className="mt-4 p-4 bg-danger-100 rounded-lg">
                  <p className="font-semibold text-danger-800">
                    ⚠️ Trial Balance does not match! Difference: ₹
                    {Math.abs(reportData.totalDebits - reportData.totalCredits).toFixed(2)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Ledger */}
          {reportType === 'ledger' && (
            <div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th className="text-right">Debit</th>
                    <th className="text-right">Credit</th>
                    <th className="text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-gray-400">
                        No transactions found for this period
                      </td>
                    </tr>
                  ) : (
                    <>
                      {reportData.transactions.map((txn: any, idx: number) => (
                        <tr key={idx}>
                          <td>{format(new Date(txn.date), 'dd/MM/yyyy')}</td>
                          <td>{txn.description}</td>
                          <td className="text-right">
                            {txn.debit > 0 ? `₹${txn.debit.toFixed(2)}` : '-'}
                          </td>
                          <td className="text-right">
                            {txn.credit > 0 ? `₹${txn.credit.toFixed(2)}` : '-'}
                          </td>
                          <td className="text-right">₹{txn.balance.toFixed(2)}</td>
                        </tr>
                      ))}
                      <tr className="font-bold bg-gray-100">
                        <td colSpan={4}>Closing Balance</td>
                        <td className="text-right">₹{reportData.closingBalance.toFixed(2)}</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
