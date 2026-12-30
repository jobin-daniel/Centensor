'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  ArrowUpDown,
  Banknote,
  Building2,
  CreditCard,
  Download,
  Home,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  AlertTriangle,
} from 'lucide-react';
import {
  Account,
  AccountBook,
  AccountStatementData,
  AccountTransactionItem,
  Category,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '@/lib/types';
import { formatCurrency } from '@/lib/formatters';
import TransactionModal from '@/components/transactions/TransactionModal';

type FilterTab = 'all' | 'expense' | 'transfer' | 'income';
type TransferDirection = 'all' | 'in' | 'out';
type SortOrder = 'desc' | 'asc';

function getAccountTypeMeta(type?: string) {
  switch (type) {
    case 'cash':
      return { label: 'Cash in Hand', icon: Banknote, color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)' };
    case 'bank':
      return { label: 'Bank Account', icon: Building2, color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' };
    case 'debit_card':
      return { label: 'Debit Card', icon: CreditCard, color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.14)' };
    case 'credit_card':
      return { label: 'Credit Card', icon: CreditCard, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.14)' };
    case 'voucher':
      return { label: 'Voucher', icon: Wallet, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' };
    default:
      return { label: type || 'Account', icon: Wallet, color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.14)' };
  }
}

function getDefaultPaymentMethod(accountType?: string): PaymentMethod {
  if (accountType === 'cash') return 'cash';
  if (accountType === 'credit_card') return 'credit_card';
  return 'debit_card';
}

function isTransferLike(type: TransactionType): boolean {
  return type === 'transfer' || type === 'bank_withdrawal' || type === 'card_settlement';
}

export default function AccountDetailPage() {
  const params = useParams<{ id: string }>();
  const accountId = params?.id;

  const [statement, setStatement] = useState<AccountStatementData | null>(null);
  const [books, setBooks] = useState<AccountBook[]>([]);
  const [allAccounts, setAllAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [transferDir, setTransferDir] = useState<TransferDirection>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Modals
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [newTxType, setNewTxType] = useState<TransactionType | null>(null);

  const loadData = useCallback(async (isInitial = false) => {
    if (!accountId) return;
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const [stmtRes, booksRes, mdRes, catRes] = await Promise.all([
        fetch(`/api/accounts/${accountId}/transactions`),
        fetch('/api/books'),
        fetch('/api/master-data'),
        fetch('/api/categories'),
      ]);

      const [stmtJson, booksJson, mdJson, catJson] = await Promise.all([
        stmtRes.json(),
        booksRes.json(),
        mdRes.json(),
        catRes.json(),
      ]);

      if (!stmtRes.ok || !stmtJson.success) {
        setError(stmtJson.error || 'Unable to load account transactions.');
        setStatement(null);
      } else {
        setStatement(stmtJson.data);
      }

      if (booksJson.success) setBooks(booksJson.books || []);
      if (mdJson.success) setAllAccounts(mdJson.data?.accounts || []);
      if (catJson.success) setCategories(catJson.categories || []);
    } catch (err) {
      console.error(err);
      setError('Network error while loading account statement.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) return;
    let ignore = false;

    async function fetchInitial() {
      try {
        const [stmtRes, booksRes, mdRes, catRes] = await Promise.all([
          fetch(`/api/accounts/${accountId}/transactions`),
          fetch('/api/books'),
          fetch('/api/master-data'),
          fetch('/api/categories'),
        ]);

        const [stmtJson, booksJson, mdJson, catJson] = await Promise.all([
          stmtRes.json(),
          booksRes.json(),
          mdRes.json(),
          catRes.json(),
        ]);

        if (ignore) return;

        if (!stmtRes.ok || !stmtJson.success) {
          setError(stmtJson.error || 'Unable to load account transactions.');
          setStatement(null);
        } else {
          setStatement(stmtJson.data);
          setError(null);
        }

        if (booksJson.success) setBooks(booksJson.books || []);
        if (mdJson.success) setAllAccounts(mdJson.data?.accounts || []);
        if (catJson.success) setCategories(catJson.categories || []);
      } catch (err) {
        console.error(err);
        if (!ignore) {
          setError('Network error while loading account statement.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      ignore = true;
    };
  }, [accountId]);

  const handleDelete = async (tx: AccountTransactionItem) => {
    const label = tx.description || tx.category_name || tx.type;
    if (!confirm(`Delete transaction "${label}" (${formatCurrency(tx.effective_amount, statement?.account.currency_code || tx.currency_code, statement?.account.currency_symbol)})?\n\nAccount balances will be automatically reverted.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/transactions?id=${tx.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        loadData(false);
      } else {
        alert(json.error || 'Failed to delete transaction');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting transaction');
    }
  };

  const filteredTransactions = useMemo(() => {
    if (!statement) return [];
    const term = searchTerm.trim().toLowerCase();

    const list = statement.transactions.filter((tx) => {
      if (activeFilter === 'expense' && tx.type !== 'expense') return false;
      if (activeFilter === 'income' && tx.type !== 'income') return false;
      if (activeFilter === 'transfer') {
        if (!isTransferLike(tx.type)) return false;
        if (transferDir !== 'all' && tx.direction !== transferDir) return false;
      }

      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;

      if (term) {
        const haystack = [
          tx.date,
          tx.description,
          tx.merchant,
          tx.notes,
          tx.category_name,
          tx.category_group,
          tx.counterparty_account_name,
          tx.income_type,
          tx.income_category,
          tx.type,
          tx.payment_method,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(term)) return false;
      }

      return true;
    });

    if (sortOrder === 'asc') {
      return [...list].reverse();
    }
    return list;
  }, [statement, activeFilter, transferDir, searchTerm, dateFrom, dateTo, sortOrder]);

  const filteredTotals = useMemo(() => {
    let inflows = 0;
    let outflows = 0;
    for (const tx of filteredTransactions) {
      if (tx.account_delta >= 0) {
        inflows += tx.account_delta;
      } else {
        outflows += Math.abs(tx.account_delta);
      }
    }
    return {
      inflows: Number(inflows.toFixed(2)),
      outflows: Number(outflows.toFixed(2)),
      net: Number((inflows - outflows).toFixed(2)),
    };
  }, [filteredTransactions]);

  const hasActiveFilters =
    activeFilter !== 'all' ||
    transferDir !== 'all' ||
    searchTerm.trim() !== '' ||
    dateFrom !== '' ||
    dateTo !== '';

  const clearFilters = () => {
    setActiveFilter('all');
    setTransferDir('all');
    setSearchTerm('');
    setDateFrom('');
    setDateTo('');
  };

  const handleExportCSV = () => {
    if (!statement || filteredTransactions.length === 0) return;
    const { account } = statement;
    const headers = [
      'ID',
      'Date',
      'Type',
      'Direction',
      'Category / Income Type',
      'Counterparty Account',
      'Payment Method',
      'Description',
      'Merchant',
      'Notes',
      `Amount (${account.currency_code})`,
      'Original Amount',
      'Original Currency',
      `Running Balance (${account.currency_code})`,
    ];

    const escapeCsv = (val: string | number | null | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredTransactions.map((tx) => [
      tx.id,
      tx.date,
      tx.type,
      tx.direction,
      escapeCsv(tx.category_name || tx.income_category || tx.income_type || ''),
      escapeCsv(tx.counterparty_account_name || ''),
      tx.payment_method,
      escapeCsv(tx.description || ''),
      escapeCsv(tx.merchant || ''),
      escapeCsv(tx.notes || ''),
      tx.account_delta.toFixed(2),
      tx.amount.toFixed(2),
      tx.currency_code,
      tx.running_balance.toFixed(2),
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = account.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
    link.setAttribute('href', url);
    link.setAttribute('download', `Centensor_${safeName}_Statement_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="container" style={{ paddingTop: '48px', paddingBottom: '80px' }}>
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '64px 24px',
            textAlign: 'center',
            color: 'var(--text-secondary)',
          }}
        >
          <RefreshCw size={24} className="spin" style={{ marginBottom: '12px', color: 'var(--primary)' }} />
          <div style={{ fontWeight: 600 }}>Loading account transactions...</div>
        </div>
      </div>
    );
  }

  if (error || !statement) {
    return (
      <div className="container" style={{ paddingTop: '32px', paddingBottom: '80px' }}>
        <Link
          href="/settings?tab=accounts"
          className="btn btn-secondary"
          style={{ textDecoration: 'none', marginBottom: '20px', display: 'inline-flex' }}
        >
          <ArrowLeft size={15} />
          <span>Back to Payment Accounts</span>
        </Link>
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid rgba(244, 63, 94, 0.3)',
            borderRadius: 'var(--radius-lg)',
            padding: '48px 24px',
            textAlign: 'center',
          }}
        >
          <AlertTriangle size={28} color="#f43f5e" style={{ marginBottom: '12px' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '6px' }}>Account Not Available</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
            {error || 'The requested payment account could not be found.'}
          </p>
        </div>
      </div>
    );
  }

  const { account, summary } = statement;
  const typeMeta = getAccountTypeMeta(account.type);
  const TypeIcon = typeMeta.icon;
  const fmt = (val: number) => formatCurrency(val, account.currency_code, account.currency_symbol);
  const netTransfers = Number((summary.totalTransfersIn - summary.totalTransfersOut).toFixed(2));
  const hasDiscrepancy = Math.abs(summary.balanceDiscrepancy) > 0.01;

  return (
    <div className="container" style={{ paddingTop: '24px', paddingBottom: '72px' }}>
      {/* Breadcrumb / Back navigation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <Link
          href="/settings?tab=accounts"
          className="btn btn-secondary"
          style={{ textDecoration: 'none', padding: '7px 14px', fontSize: '13px' }}
        >
          <ArrowLeft size={15} />
          <span>Back to Payment Accounts</span>
        </Link>
        <Link
          href="/"
          className="btn btn-secondary"
          style={{ textDecoration: 'none', padding: '7px 14px', fontSize: '13px' }}
        >
          <Home size={14} />
          <span>Home</span>
        </Link>
      </div>

      {/* Account Header Banner */}
      <div
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '22px 24px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: typeMeta.bg,
              color: typeMeta.color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              border: `1px solid ${typeMeta.color}40`,
            }}
          >
            <TypeIcon size={24} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                {account.name}
              </h1>
              <span
                className="badge"
                style={{
                  background: typeMeta.bg,
                  color: typeMeta.color,
                  border: `1px solid ${typeMeta.color}40`,
                  fontSize: '11px',
                }}
              >
                {typeMeta.label}
              </span>
              {account.book_name && (
                <span className="badge badge-debit" style={{ fontSize: '11px' }}>
                  {account.book_name}
                </span>
              )}
              <span
                className="badge"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '11px',
                }}
              >
                {account.currency_code}
              </span>
              {account.is_active === 0 && (
                <span
                  className="badge"
                  style={{
                    background: 'rgba(244, 63, 94, 0.15)',
                    color: '#f43f5e',
                    border: '1px solid rgba(244, 63, 94, 0.3)',
                    fontSize: '11px',
                  }}
                >
                  Inactive
                </span>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                flexWrap: 'wrap',
                fontSize: '12px',
                color: 'var(--text-secondary)',
                marginTop: '6px',
              }}
            >
              <span>{summary.totalCount} total transaction{summary.totalCount === 1 ? '' : 's'}</span>
              {account.institution_name && (
                <span>
                  Institution: <strong style={{ color: 'var(--text-primary)' }}>{account.institution_name}</strong>
                </span>
              )}
              {account.account_number_last4 && (
                <span className="tabular-nums">•••• {account.account_number_last4}</span>
              )}
              {account.credit_limit ? (
                <span>
                  Limit: <strong style={{ color: 'var(--text-primary)' }}>{fmt(account.credit_limit)}</strong>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setNewTxType('expense')}
          >
            <Plus size={15} />
            <span>Add Transaction</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setNewTxType('transfer')}
          >
            <ArrowRightLeft size={14} color="#a78bfa" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCSV}
            disabled={filteredTransactions.length === 0}
            style={{ opacity: filteredTransactions.length === 0 ? 0.5 : 1 }}
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadData(false)}
            title="Refresh transactions"
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : undefined} />
          </button>
        </div>
      </div>

      {/* Discrepancy warning (only shown when computed ledger differs from stored balance) */}
      {hasDiscrepancy && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            color: '#fbbf24',
            fontSize: '12px',
            marginBottom: '20px',
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>
            Stored balance ({fmt(summary.currentBalance)}) differs from computed ledger balance ({fmt(summary.computedBalance)}) by{' '}
            <strong className="tabular-nums">{fmt(summary.balanceDiscrepancy)}</strong>.
          </span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '14px',
          marginBottom: '20px',
        }}
      >
        {/* Opening Balance */}
        <div className="account-kpi-card">
          <div className="account-kpi-label">
            <Wallet size={14} color="var(--text-muted)" />
            <span>Opening Balance</span>
          </div>
          <div className="account-kpi-value tabular-nums">{fmt(summary.openingBalance)}</div>
          <div className="account-kpi-sub">Starting balance</div>
        </div>

        {/* Total Income */}
        <div className="account-kpi-card">
          <div className="account-kpi-label">
            <TrendingUp size={14} color="#10b981" />
            <span>Total Income</span>
          </div>
          <div className="account-kpi-value tabular-nums" style={{ color: '#10b981' }}>
            + {fmt(summary.totalIncome)}
          </div>
          <div className="account-kpi-sub">
            {summary.incomeCount} entr{summary.incomeCount === 1 ? 'y' : 'ies'}
          </div>
        </div>

        {/* Total Expenses */}
        <div className="account-kpi-card">
          <div className="account-kpi-label">
            <TrendingDown size={14} color="#f43f5e" />
            <span>Total Expenses</span>
          </div>
          <div className="account-kpi-value tabular-nums" style={{ color: '#f43f5e' }}>
            - {fmt(summary.totalExpenses)}
          </div>
          <div className="account-kpi-sub">
            {summary.expenseCount} expense{summary.expenseCount === 1 ? '' : 's'}
          </div>
        </div>

        {/* Transfers */}
        <div className="account-kpi-card">
          <div className="account-kpi-label">
            <ArrowRightLeft size={14} color="#a78bfa" />
            <span>Transfers ({summary.transferCount})</span>
          </div>
          <div
            className="account-kpi-value tabular-nums"
            style={{ color: netTransfers >= 0 ? '#a78bfa' : '#f59e0b' }}
          >
            {netTransfers >= 0 ? '+ ' : '- '}
            {fmt(Math.abs(netTransfers))}
          </div>
          <div className="account-kpi-sub" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ color: '#34d399' }}>In: {fmt(summary.totalTransfersIn)}</span>
            <span style={{ color: '#fb7185' }}>Out: {fmt(summary.totalTransfersOut)}</span>
          </div>
        </div>

        {/* Current Balance */}
        <div
          className="account-kpi-card"
          style={{
            borderColor: 'rgba(139, 92, 246, 0.4)',
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.14) 0%, rgba(236, 72, 153, 0.08) 100%), var(--bg-surface)',
          }}
        >
          <div className="account-kpi-label">
            <TypeIcon size={14} color="#a78bfa" />
            <span>Current Balance</span>
          </div>
          <div className="account-kpi-value tabular-nums" style={{ fontSize: '21px' }}>
            {fmt(summary.currentBalance)}
          </div>
          <div className="account-kpi-sub">
            Net change:{' '}
            <strong
              className="tabular-nums"
              style={{ color: summary.netChange >= 0 ? '#10b981' : '#f43f5e' }}
            >
              {summary.netChange >= 0 ? '+' : '-'}
              {fmt(Math.abs(summary.netChange))}
            </strong>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '16px',
          marginBottom: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {/* Type Segmented Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${activeFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: '12px' }}
              onClick={() => {
                setActiveFilter('all');
                setTransferDir('all');
              }}
            >
              All ({summary.totalCount})
            </button>
            <button
              type="button"
              className={`btn ${activeFilter === 'expense' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: '12px' }}
              onClick={() => {
                setActiveFilter('expense');
                setTransferDir('all');
              }}
            >
              <TrendingDown size={13} color={activeFilter === 'expense' ? '#fff' : '#f43f5e'} />
              <span>Expenses ({summary.expenseCount})</span>
            </button>
            <button
              type="button"
              className={`btn ${activeFilter === 'transfer' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: '12px' }}
              onClick={() => setActiveFilter('transfer')}
            >
              <ArrowRightLeft size={13} color={activeFilter === 'transfer' ? '#fff' : '#a78bfa'} />
              <span>Transfers ({summary.transferCount})</span>
            </button>
            <button
              type="button"
              className={`btn ${activeFilter === 'income' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: '12px' }}
              onClick={() => {
                setActiveFilter('income');
                setTransferDir('all');
              }}
            >
              <TrendingUp size={13} color={activeFilter === 'income' ? '#fff' : '#10b981'} />
              <span>Income ({summary.incomeCount})</span>
            </button>

            {activeFilter === 'transfer' && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  marginLeft: '6px',
                  padding: '3px',
                  borderRadius: 'var(--radius-full)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {(['all', 'in', 'out'] as TransferDirection[]).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => setTransferDir(dir)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '11px',
                      fontWeight: 700,
                      borderRadius: 'var(--radius-full)',
                      border: 'none',
                      cursor: 'pointer',
                      background: transferDir === dir ? 'rgba(139, 92, 246, 0.25)' : 'transparent',
                      color: transferDir === dir ? '#a78bfa' : 'var(--text-secondary)',
                    }}
                  >
                    {dir === 'all'
                      ? `All (${summary.transferCount})`
                      : dir === 'in'
                      ? `In (${summary.transferInCount})`
                      : `Out (${summary.transferOutCount})`}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              title="Toggle chronological sort order"
            >
              <ArrowUpDown size={13} />
              <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: '12px', color: 'var(--text-secondary)' }}
                onClick={clearFilters}
              >
                <RotateCcw size={13} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Date Range */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1', minWidth: '220px' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="form-input"
              style={{ width: '100%', paddingLeft: '36px' }}
              placeholder="Search description, merchant, category, counterparty account..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>From</label>
            <input
              type="date"
              className="form-input"
              style={{ width: '150px' }}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>To</label>
            <input
              type="date"
              className="form-input"
              style={{ width: '150px' }}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr
                style={{
                  background: 'var(--bg-surface-elevated)',
                  borderBottom: '1px solid var(--border-strong)',
                  textAlign: 'left',
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: 'var(--text-secondary)',
                }}
              >
                <th style={{ padding: '12px 16px' }}>Date</th>
                <th style={{ padding: '12px 16px' }}>Type</th>
                <th style={{ padding: '12px 16px' }}>Category / Source</th>
                <th style={{ padding: '12px 16px' }}>Counterparty / Method</th>
                <th style={{ padding: '12px 16px' }}>Description / Merchant</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Amount</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Running Balance</th>
                <th style={{ padding: '12px 16px', textAlign: 'center', width: '80px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    {statement.transactions.length === 0
                      ? 'No transactions recorded in this account yet.'
                      : 'No transactions match your current filters.'}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const isTransfer = isTransferLike(tx.type);
                  const isIn = tx.direction === 'in';
                  const amountColor =
                    tx.type === 'income'
                      ? '#10b981'
                      : isTransfer
                      ? isIn
                        ? '#34d399'
                        : '#a78bfa'
                      : '#f43f5e';

                  const transferLabel =
                    tx.type === 'bank_withdrawal'
                      ? isIn
                        ? 'Cash Withdrawal In'
                        : 'Cash Withdrawal Out'
                      : tx.type === 'card_settlement'
                      ? isIn
                        ? 'Card Settlement In'
                        : 'Card Settlement Out'
                      : isIn
                      ? 'Transfer In'
                      : 'Transfer Out';

                  return (
                    <tr
                      key={tx.id}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                      }}
                    >
                      <td style={{ padding: '12px 16px', whiteSpace: 'nowrap', fontWeight: 600 }} className="tabular-nums">
                        {tx.date}
                      </td>

                      {/* Type Badge */}
                      <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                        {tx.type === 'income' ? (
                          <span
                            className="badge"
                            style={{
                              background: 'rgba(16, 185, 129, 0.15)',
                              color: '#10b981',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <ArrowDownLeft size={12} />
                            Income
                          </span>
                        ) : isTransfer ? (
                          <span
                            className="badge"
                            style={{
                              background: isIn ? 'rgba(52, 211, 153, 0.14)' : 'rgba(139, 92, 246, 0.15)',
                              color: isIn ? '#34d399' : '#a78bfa',
                              border: isIn
                                ? '1px solid rgba(52, 211, 153, 0.3)'
                                : '1px solid rgba(139, 92, 246, 0.3)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            {isIn ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                            {transferLabel}
                          </span>
                        ) : (
                          <span
                            className="badge"
                            style={{
                              background: 'rgba(244, 63, 94, 0.14)',
                              color: '#fb7185',
                              border: '1px solid rgba(244, 63, 94, 0.28)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <ArrowUpRight size={12} />
                            Expense
                          </span>
                        )}
                      </td>

                      {/* Category / Source */}
                      <td style={{ padding: '12px 16px' }}>
                        {tx.category_name ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                            <span
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                backgroundColor: tx.category_color || 'var(--primary)',
                                flexShrink: 0,
                              }}
                            />
                            <div>
                              <div style={{ fontWeight: 600 }}>{tx.category_name}</div>
                              {tx.category_group && (
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                  {tx.category_group}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : tx.type === 'income' ? (
                          <div>
                            <div style={{ color: '#10b981', fontWeight: 600 }}>
                              {tx.income_category || tx.income_type || 'Income'}
                            </div>
                            {tx.income_category && tx.income_type && (
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                                {tx.income_type.replace(/_/g, ' ')}
                              </div>
                            )}
                          </div>
                        ) : isTransfer ? (
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                            Internal Account Move
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Uncategorized</span>
                        )}
                      </td>

                      {/* Counterparty / Payment Method */}
                      <td style={{ padding: '12px 16px' }}>
                        {isTransfer ? (
                          tx.counterparty_account_id ? (
                            <Link
                              href={`/accounts/${tx.counterparty_account_id}`}
                              style={{
                                color: 'var(--text-primary)',
                                textDecoration: 'none',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                              title={`Open ${tx.counterparty_account_name || 'account'} transactions`}
                            >
                              <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                                {isIn ? 'From' : 'To'}
                              </span>
                              <span style={{ borderBottom: '1px dashed var(--border-strong)' }}>
                                {tx.counterparty_account_name || 'Account'}
                              </span>
                            </Link>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>
                              {isIn ? 'From' : 'To'} Deleted Account
                            </span>
                          )
                        ) : (
                          <span
                            className={`badge ${
                              tx.payment_method === 'cash'
                                ? 'badge-cash'
                                : tx.payment_method === 'credit_card'
                                ? 'badge-credit'
                                : 'badge-debit'
                            }`}
                          >
                            {tx.payment_method === 'cash'
                              ? 'Cash'
                              : tx.payment_method === 'credit_card'
                              ? 'Credit Card'
                              : 'Debit / Bank'}
                          </span>
                        )}
                      </td>

                      {/* Description / Merchant */}
                      <td style={{ padding: '12px 16px', maxWidth: '300px' }}>
                        <div style={{ fontWeight: 500 }}>{tx.description || '-'}</div>
                        {(tx.merchant || tx.notes) && (
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {tx.merchant}
                            {tx.merchant && tx.notes ? ' · ' : ''}
                            {tx.notes}
                          </div>
                        )}
                      </td>

                      {/* Signed Amount */}
                      <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div
                          className="tabular-nums"
                          style={{
                            fontWeight: 700,
                            color: tx.account_delta === 0 ? 'var(--text-muted)' : amountColor,
                          }}
                        >
                          {tx.account_delta > 0 ? '+ ' : tx.account_delta < 0 ? '- ' : ''}
                          {fmt(tx.effective_amount)}
                        </div>
                        {tx.is_cross_currency && tx.currency_code !== account.currency_code && (
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }} className="tabular-nums">
                            Orig: {formatCurrency(tx.amount, tx.currency_code, tx.currency_symbol)}
                          </div>
                        )}
                      </td>

                      {/* Running Balance */}
                      <td
                        style={{
                          padding: '12px 16px',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                          color: tx.running_balance < 0 ? '#fb7185' : 'var(--text-primary)',
                        }}
                        className="tabular-nums"
                      >
                        {fmt(tx.running_balance)}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '12px 16px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => setEditingTx(tx)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: '5px',
                              borderRadius: 'var(--radius-sm)',
                            }}
                            title="Edit transaction"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: '5px',
                              borderRadius: 'var(--radius-sm)',
                            }}
                            title="Delete transaction"
                          >
                            <Trash2 size={14} />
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

        {/* Footer Totals Bar */}
        {filteredTransactions.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '12px 16px',
              background: 'var(--bg-surface-elevated)',
              borderTop: '1px solid var(--border-strong)',
              fontSize: '12px',
              color: 'var(--text-secondary)',
            }}
          >
            <div>
              Showing <strong style={{ color: 'var(--text-primary)' }}>{filteredTransactions.length}</strong> of{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{summary.totalCount}</strong> transactions
              {hasActiveFilters ? ' (running balance reflects full account history)' : ''}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <span>
                Inflows:{' '}
                <strong className="tabular-nums" style={{ color: '#10b981' }}>
                  + {fmt(filteredTotals.inflows)}
                </strong>
              </span>
              <span>
                Outflows:{' '}
                <strong className="tabular-nums" style={{ color: '#f43f5e' }}>
                  - {fmt(filteredTotals.outflows)}
                </strong>
              </span>
              <span>
                Net:{' '}
                <strong
                  className="tabular-nums"
                  style={{ color: filteredTotals.net >= 0 ? '#10b981' : '#f43f5e' }}
                >
                  {filteredTotals.net >= 0 ? '+ ' : '- '}
                  {fmt(Math.abs(filteredTotals.net))}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      {newTxType && (
        <TransactionModal
          books={books}
          activeBookId={account.book_id}
          accounts={allAccounts}
          categories={categories}
          initialType={newTxType}
          initialAccountId={account.id}
          initialPaymentMethod={getDefaultPaymentMethod(account.type)}
          onClose={() => setNewTxType(null)}
          onSuccess={() => {
            setNewTxType(null);
            loadData(false);
          }}
        />
      )}

      {/* Edit Transaction Modal */}
      {editingTx && (
        <TransactionModal
          books={books}
          activeBookId={editingTx.book_id || account.book_id}
          accounts={allAccounts}
          categories={categories}
          editTransaction={editingTx}
          onClose={() => setEditingTx(null)}
          onSuccess={() => {
            setEditingTx(null);
            loadData(false);
          }}
        />
      )}
    </div>
  );
}
