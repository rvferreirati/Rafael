import React, { useState } from 'react';
import {
  Home,
  FileSpreadsheet,
  Users,
  History,
  Building2,
  HelpCircle,
  LogOut,
  RefreshCw,
  Boxes,
  Menu,
  ChevronDown,
  ChevronLeft,
  ShoppingCart,
  SlidersHorizontal,
  Cloud,
  X,
} from 'lucide-react';

export type TabType = 'home' | 'create-order' | 'stock' | 'customers' | 'history' | 'settings';

interface HeaderProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onOpenHelp: () => void;
  onOpenCatalog?: () => void;
  onSyncCatalog?: () => void;
  isSyncing?: boolean;
  ordersCount: number;
  customersCount: number;
  stockCount?: number;
  catalogCount?: number;
  companyName?: string;
  currentUser?: { username: string; name: string } | null;
  onLogout?: () => void;
  children?: React.ReactNode;
}

const TAB_BREADCRUMBS: Record<TabType, { group?: string; label: string }> = {
  home: { label: 'Início' },
  'create-order': { group: 'Vendas e Pedidos', label: 'Pedidos' },
  history: { group: 'Vendas e Pedidos', label: 'Histórico de Pedidos' },
  stock: { group: 'Compras e Estoque', label: 'Estoque de Produtos' },
  customers: { label: 'Clientes' },
  settings: { group: 'Configurações', label: 'Dados da Empresa' },
};

const BrandEmblem: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="3" y="8" width="30" height="21" rx="4" fill="#F5B718" />
    <path d="M11 9V6.5C11 4.567 12.567 3 14.5 3H21.5C23.433 3 25 4.567 25 6.5V9" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M12.5 16.5C14.2 19.2 16.1 20.5 18 20.5C19.9 20.5 21.8 19.2 23.5 16.5" stroke="#192639" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

const CompanyFolderIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-6' }) => (
  <svg viewBox="0 0 36 30" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="M2 5.5C2 3.84315 3.34315 2.5 5 2.5H13L16 6.5H31C32.6569 6.5 34 7.84315 34 9.5V24.5C34 26.1569 32.6569 27.5 31 27.5H5C3.34315 27.5 2 26.1569 2 24.5V5.5Z"
      fill="#FACC15"
      stroke="#1E293B"
      strokeWidth="1.8"
    />
    <path d="M2 10.5H34" stroke="#1E293B" strokeWidth="1.5" />
  </svg>
);

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenHelp,
  onOpenCatalog,
  onSyncCatalog,
  isSyncing,
  ordersCount,
  customersCount,
  stockCount,
  catalogCount,
  companyName = 'ARTEX7',
  currentUser,
  onLogout,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<{
    stock: boolean;
    sales: boolean;
    settings: boolean;
  }>({
    stock: true,
    sales: true,
    settings: false,
  });

  const toggleGroup = (group: 'stock' | 'sales' | 'settings') => {
    if (sidebarCollapsed) {
      setSidebarCollapsed(false);
      setOpenGroups((prev) => ({ ...prev, [group]: true }));
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const handleSelectTab = (tab: TabType) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };

  const breadcrumb = TAB_BREADCRUMBS[activeTab] || TAB_BREADCRUMBS.home;

  const renderSidebarNav = (isMobileDrawer: boolean) => {
    const collapsed = !isMobileDrawer && sidebarCollapsed;

    const itemBase =
      'w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors cursor-pointer whitespace-nowrap';
    const activeClass = 'bg-[#2e4363] text-white font-semibold';
    const inactiveClass = 'text-slate-200/90 hover:bg-white/10 hover:text-white font-medium';
    const subItemBase =
      'w-full flex items-center justify-between gap-2 pl-9 pr-3 py-2 rounded-lg text-[12.5px] transition-colors cursor-pointer whitespace-nowrap';

    return (
      <div className="flex flex-col h-full bg-[#22324a] text-slate-100 select-none">
        {/* Top-left Brand Header (h-14 matching top white navbar) */}
        <div className="h-14 px-3.5 bg-[#192639] border-b border-white/10 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className={`flex items-center gap-2.5 cursor-pointer overflow-hidden ${collapsed ? 'mx-auto' : ''}`}
            title="Ir para Início"
          >
            <BrandEmblem className="w-7 h-7 shrink-0" />
            {!collapsed && (
              <span className="text-[17px] font-extrabold tracking-tight text-white leading-none whitespace-nowrap">
                ARTEX7<span className="text-[#f5b718]">shop</span>
              </span>
            )}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
              aria-label="Fechar menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {/* Início */}
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className={`${itemBase} ${activeTab === 'home' ? activeClass : inactiveClass}`}
            title="Início"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Home className={`w-4 h-4 shrink-0 ${activeTab === 'home' ? 'text-[#f5b718]' : 'text-slate-300'}`} />
              {!collapsed && <span className="truncate">Início</span>}
            </span>
          </button>

          {/* Vendas e Pedidos (Group) */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => toggleGroup('sales')}
              className={`${itemBase} ${
                activeTab === 'create-order' || activeTab === 'history'
                  ? 'text-white font-semibold hover:bg-white/10'
                  : inactiveClass
              }`}
              title="Vendas e Pedidos"
            >
              <span className="flex items-center gap-3 min-w-0">
                <ShoppingCart
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'create-order' || activeTab === 'history' ? 'text-[#f5b718]' : 'text-slate-300'
                  }`}
                />
                {!collapsed && <span className="truncate">Vendas e Pedidos</span>}
              </span>
              {!collapsed && (
                openGroups.sales ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )
              )}
            </button>

            {!collapsed && openGroups.sales && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => handleSelectTab('create-order')}
                  className={`${subItemBase} ${activeTab === 'create-order' ? activeClass : inactiveClass}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileSpreadsheet className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'create-order' ? 'text-[#f5b718]' : 'text-slate-400'}`} />
                    <span className="truncate">Pedidos</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectTab('history')}
                  className={`${subItemBase} ${activeTab === 'history' ? activeClass : inactiveClass}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <History className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'history' ? 'text-[#f5b718]' : 'text-slate-400'}`} />
                    <span className="truncate">Histórico</span>
                  </span>
                  <span className="text-[11px] font-mono text-slate-300/80 tabular-nums shrink-0">
                    {ordersCount}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Compras e Estoque (Group) */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => toggleGroup('stock')}
              className={`${itemBase} ${
                activeTab === 'stock' ? 'text-white font-semibold hover:bg-white/10' : inactiveClass
              }`}
              title="Compras e Estoque"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Boxes className={`w-4 h-4 shrink-0 ${activeTab === 'stock' ? 'text-[#f5b718]' : 'text-slate-300'}`} />
                {!collapsed && <span className="truncate">Compras e Estoque</span>}
              </span>
              {!collapsed && (
                openGroups.stock ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )
              )}
            </button>

            {!collapsed && openGroups.stock && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => handleSelectTab('stock')}
                  className={`${subItemBase} ${activeTab === 'stock' ? activeClass : inactiveClass}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Boxes className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'stock' ? 'text-[#f5b718]' : 'text-slate-400'}`} />
                    <span className="truncate">Estoque</span>
                  </span>
                  {stockCount !== undefined && (
                    <span className="text-[11px] font-mono text-slate-300/80 tabular-nums shrink-0">
                      {stockCount}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Clientes */}
          <button
            type="button"
            onClick={() => handleSelectTab('customers')}
            className={`${itemBase} ${activeTab === 'customers' ? activeClass : inactiveClass}`}
            title="Clientes"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Users className={`w-4 h-4 shrink-0 ${activeTab === 'customers' ? 'text-[#f5b718]' : 'text-slate-300'}`} />
              {!collapsed && <span className="truncate">Clientes</span>}
            </span>
            {!collapsed && (
              <span className="text-[11px] font-mono text-slate-300/80 tabular-nums shrink-0">
                {customersCount}
              </span>
            )}
          </button>

          {/* Configurações (Group) */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => toggleGroup('settings')}
              className={`${itemBase} ${
                activeTab === 'settings' ? 'text-white font-semibold hover:bg-white/10' : inactiveClass
              }`}
              title="Configurações"
            >
              <span className="flex items-center gap-3 min-w-0">
                <SlidersHorizontal
                  className={`w-4 h-4 shrink-0 ${activeTab === 'settings' ? 'text-[#f5b718]' : 'text-slate-300'}`}
                />
                {!collapsed && <span className="truncate">Configurações</span>}
              </span>
              {!collapsed && (
                openGroups.settings ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )
              )}
            </button>

            {!collapsed && openGroups.settings && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  className={`${subItemBase} ${activeTab === 'settings' ? activeClass : inactiveClass}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Building2 className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'settings' ? 'text-[#f5b718]' : 'text-slate-400'}`} />
                    <span className="truncate">Dados da Empresa</span>
                  </span>
                </button>

                {onSyncCatalog && (
                  <button
                    type="button"
                    onClick={() => {
                      onSyncCatalog();
                      setMobileMenuOpen(false);
                    }}
                    className={`${subItemBase} ${inactiveClass}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Cloud className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">Sincronizar Nuvem</span>
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Divider + Ajuda */}
          <div className="pt-3 mt-3 border-t border-white/10 space-y-1">
            <button
              type="button"
              onClick={() => {
                onOpenHelp();
                setMobileMenuOpen(false);
              }}
              className={`${itemBase} ${inactiveClass}`}
              title="Ajuda & Guia"
            >
              <span className="flex items-center gap-3 min-w-0">
                <HelpCircle className="w-4 h-4 shrink-0 text-slate-300" />
                {!collapsed && <span className="truncate">Guia de Uso</span>}
              </span>
            </button>
          </div>
        </nav>

        {/* Bottom Sidebar Footer matching reference "by softcom" strip */}
        <div className="h-11 px-4 bg-[#192639] border-t border-white/10 flex items-center shrink-0">
          {!collapsed ? (
            <div className="flex items-center gap-2 text-slate-300/90">
              <span className="text-[10px] font-semibold lowercase text-slate-400">by</span>
              <CompanyFolderIcon className="w-4 h-3.5 shrink-0" />
              <span className="text-xs font-extrabold tracking-wide text-white">
                ARTEX7
              </span>
            </div>
          ) : (
            <CompanyFolderIcon className="w-5 h-4 mx-auto" />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#eef1f5] text-slate-800">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden md:block shrink-0 h-screen sticky top-0 z-30 border-r border-[#172233] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Slide-out Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-2xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-2xl">
            {renderSidebarNav(true)}
          </aside>
        </div>
      )}

      {/* Right Shell: Top Navbar + Workspace Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top White Navbar (h-14 matching screenshot) */}
        <header className="h-14 bg-white border-b border-slate-200 sticky top-0 z-30 px-3 sm:px-5 flex items-center justify-between gap-4">
          {/* Left Zone: Amber Hamburger + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileMenuOpen((v) => !v);
                } else {
                  setSidebarCollapsed((v) => !v);
                }
              }}
              className="p-1.5 rounded-lg text-[#e59a15] hover:bg-amber-50 transition-colors cursor-pointer shrink-0"
              title="Alternar menu lateral"
              aria-label="Alternar menu lateral"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0 whitespace-nowrap overflow-hidden">
              <button
                type="button"
                onClick={() => handleSelectTab('home')}
                className="flex items-center gap-1.5 hover:text-slate-900 font-medium cursor-pointer shrink-0"
              >
                <Home className="w-3.5 h-3.5 text-slate-400" />
                <span>Início</span>
              </button>

              {activeTab !== 'home' && (
                <>
                  {breadcrumb.group && (
                    <>
                      <span className="text-slate-300 hidden sm:inline">›</span>
                      <span className="hidden sm:inline text-slate-500 truncate">
                        {breadcrumb.group}
                      </span>
                    </>
                  )}
                  <span className="text-slate-300">›</span>
                  <span className="font-semibold text-slate-800 truncate">
                    {breadcrumb.label}
                  </span>
                </>
              )}
            </nav>
          </div>

          {/* Right Zone: Real Action Controls + Company/User Lockup */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onSyncCatalog && (
              <button
                type="button"
                onClick={onSyncCatalog}
                disabled={isSyncing}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                title="Sincronizar Banco de Dados com todos os dispositivos (PC e Celular)"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sincronizar</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenHelp}
              className="p-1.5 sm:px-2.5 sm:py-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Ver guia de uso"
            >
              <HelpCircle className="w-4 h-4 text-slate-500" />
              <span className="hidden lg:inline">Ajuda</span>
            </button>

            {currentUser && (
              <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  className="flex items-center gap-2 text-left hover:bg-slate-50 rounded-lg px-1.5 py-1 transition-colors cursor-pointer"
                  title="Abrir dados da empresa"
                >
                  <CompanyFolderIcon className="w-7 h-6 shrink-0" />
                  <div className="hidden sm:block leading-tight">
                    <div className="text-[11px] font-extrabold text-[#d98a00] uppercase tracking-wide whitespace-nowrap">
                      {currentUser.name}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                      {companyName || 'ARTEX7'} · MATRIZ
                    </div>
                  </div>
                </button>

                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Sair do sistema"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <div className="flex-1 flex flex-col">
          {children}
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (Compact, thumb-friendly for phones) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-slate-200 px-1.5 flex justify-around items-center">
        <button
          type="button"
          onClick={() => handleSelectTab('home')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'home' ? 'text-[#22324a] font-bold bg-slate-100' : 'text-slate-500'
          }`}
        >
          <Home className={`w-4 h-4 ${activeTab === 'home' ? 'text-[#e59a15]' : ''}`} />
          <span className="text-[10px]">Início</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('create-order')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'create-order' ? 'text-[#22324a] font-bold bg-slate-100' : 'text-slate-500'
          }`}
        >
          <FileSpreadsheet className={`w-4 h-4 ${activeTab === 'create-order' ? 'text-[#e59a15]' : ''}`} />
          <span className="text-[10px]">Pedidos</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('stock')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'stock' ? 'text-[#22324a] font-bold bg-slate-100' : 'text-slate-500'
          }`}
        >
          <Boxes className={`w-4 h-4 ${activeTab === 'stock' ? 'text-[#e59a15]' : ''}`} />
          <span className="text-[10px]">Estoque</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('customers')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'customers' ? 'text-[#22324a] font-bold bg-slate-100' : 'text-slate-500'
          }`}
        >
          <Users className={`w-4 h-4 ${activeTab === 'customers' ? 'text-[#e59a15]' : ''}`} />
          <span className="text-[10px]">Clientes</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('history')}
          className={`flex-1 py-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'history' ? 'text-[#22324a] font-bold bg-slate-100' : 'text-slate-500'
          }`}
        >
          <History className={`w-4 h-4 ${activeTab === 'history' ? 'text-[#e59a15]' : ''}`} />
          <span className="text-[10px]">Histórico</span>
        </button>
      </nav>
    </div>
  );
};
