import React from 'react';
import { Plus } from 'lucide-react';
import { TabType } from './Header';

interface HomeTabProps {
  onNavigate: (tab: TabType) => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({ onNavigate }) => {
  return (
    <div className="min-h-[calc(100vh-11rem)] flex items-center justify-center">
      <button
        type="button"
        onClick={() => onNavigate('create-order')}
        className="px-7 py-4 bg-[#22324a] hover:bg-[#192639] active:bg-[#141f2e] text-white font-bold text-sm sm:text-base rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2.5 cursor-pointer"
      >
        <Plus className="w-5 h-5 text-[#f5b718]" />
        <span>Criar Pedido</span>
      </button>
    </div>
  );
};
