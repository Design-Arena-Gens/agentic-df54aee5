'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const menuItems = [
  { name: 'Dashboard', path: '/', icon: '📊' },
  { name: 'Journal', path: '/journal', icon: '📝' },
  { name: 'Parties', path: '/parties', icon: '👥' },
  { name: 'Inventory', path: '/inventory', icon: '📦' },
  { name: 'Invoicing', path: '/invoicing', icon: '🧾' },
  { name: 'Reports', path: '/reports', icon: '📈' },
  { name: 'Settings', path: '/settings', icon: '⚙️' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <aside className="w-64 bg-primary-800 text-white flex flex-col" role="navigation" aria-label="Main navigation">
      <div className="p-6 border-b border-primary-700">
        <h1 className="text-2xl font-bold">YOUREKA</h1>
        <p className="text-sm text-primary-200">by QUAZENTA</p>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <ul>
          {menuItems.map((item) => {
            const isActive = pathname === item.path;
            return (
              <li key={item.path}>
                <Link
                  href={item.path}
                  className={`flex items-center px-6 py-3 hover:bg-primary-700 transition-colors ${
                    isActive ? 'bg-primary-700 border-l-4 border-white' : ''
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="mr-3 text-xl" aria-hidden="true">{item.icon}</span>
                  <span className="font-medium">{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-6 border-t border-primary-700">
        <p className="text-xs text-primary-200">
          Version 1.0.0
        </p>
      </div>
    </aside>
  );
}
