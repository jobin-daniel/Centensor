'use client';

import React, { useState, useEffect } from 'react';
import MonthlyBudgetManager from '@/components/budget/MonthlyBudgetManager';
import { AccountBook } from '@/lib/types';

export default function BudgetPage() {
  const [books, setBooks] = useState<AccountBook[]>([]);
  const [activeBookId, setActiveBookId] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('centensor_active_book_id');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed)) return parsed;
      }
    }
    return 2;
  });
  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);

  useEffect(() => {
    async function loadBooks() {
      try {
        const res = await fetch('/api/books');
        const json = await res.json();
        if (json.success && json.books.length > 0) {
          setBooks(json.books);
          const savedId = typeof window !== 'undefined' ? localStorage.getItem('centensor_active_book_id') : null;
          const parsedSaved = savedId ? parseInt(savedId, 10) : null;
          const matchingSaved = parsedSaved ? json.books.find((b: AccountBook) => b.id === parsedSaved) : null;
          const defaultBook = matchingSaved || json.books.find((b: AccountBook) => b.is_default) || json.books[0];
          if (defaultBook) {
            setActiveBookId(defaultBook.id);
          }
        }
      } catch (e) {
        console.error('Error loading books on budget page:', e);
      }
    }
    loadBooks();
  }, []);

  const handleBookChange = (bId: number) => {
    setActiveBookId(bId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('centensor_active_book_id', String(bId));
    }
  };

  return (
    <MonthlyBudgetManager
      books={books}
      activeBookId={activeBookId}
      year={year}
      month={month}
      onBookChange={handleBookChange}
      onMonthChange={(y, m) => {
        setYear(y);
        setMonth(m);
      }}
    />
  );
}
