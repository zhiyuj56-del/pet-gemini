import React from 'react';

interface BottomNavProps {
  activeTab: 'discover' | 'favorites' | 'messages' | 'my-adoptions';
  favoriteCount: number;
  unreadMessageCount: number;
  applicationCount: number;
  onNavigateDiscover: () => void;
  onNavigateFavorites: () => void;
  onNavigateMessages: () => void;
  onNavigateMyAdoptions: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  favoriteCount,
  unreadMessageCount,
  applicationCount,
  onNavigateDiscover,
  onNavigateFavorites,
  onNavigateMessages,
  onNavigateMyAdoptions,
}) => {
  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant px-gutter-md py-gutter-sm"
    >
      <div className="grid grid-cols-4 items-center max-w-lg mx-auto">
        <button
          type="button"
          onClick={onNavigateDiscover}
          aria-current={activeTab === 'discover' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs min-h-[44px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-light-primary rounded-lg ${
            activeTab === 'discover'
              ? 'text-light-primary'
              : 'text-light-on-surface-variant hover:text-light-primary'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[22px] ${
              activeTab === 'discover' ? 'material-symbols-filled' : ''
            }`}
          >
            explore
          </span>
          <span className="font-label text-[11px] leading-4 font-medium tracking-[0.2px] whitespace-nowrap">
            发现
          </span>
        </button>

        <button
          type="button"
          onClick={onNavigateFavorites}
          aria-current={activeTab === 'favorites' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs min-h-[44px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-light-primary rounded-lg ${
            activeTab === 'favorites'
              ? 'text-light-primary'
              : 'text-light-on-surface-variant hover:text-light-primary'
          }`}
        >
          <div className="relative">
            <span
              className={`material-symbols-outlined text-[22px] ${
                activeTab === 'favorites' ? 'material-symbols-filled' : ''
              }`}
            >
              {activeTab === 'favorites' ? 'favorite' : 'favorite_border'}
            </span>
            {favoriteCount > 0 && (
              <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white font-mono text-[10px] leading-4 font-medium text-center tabular-nums">
                {favoriteCount}
              </span>
            )}
          </div>
          <span className="font-label text-[11px] leading-4 font-medium tracking-[0.2px] whitespace-nowrap">
            收藏
          </span>
        </button>

        <button
          type="button"
          onClick={onNavigateMessages}
          aria-current={activeTab === 'messages' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs min-h-[44px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-light-primary rounded-lg ${
            activeTab === 'messages'
              ? 'text-light-primary'
              : 'text-light-on-surface-variant hover:text-light-primary'
          }`}
        >
          <div className="relative">
            <span
              className={`material-symbols-outlined text-[22px] ${
                activeTab === 'messages' ? 'material-symbols-filled' : ''
              }`}
            >
              chat_bubble
            </span>
            {unreadMessageCount > 0 && (
              <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white font-mono text-[10px] leading-4 font-medium text-center tabular-nums">
                {unreadMessageCount}
              </span>
            )}
          </div>
          <span className="font-label text-[11px] leading-4 font-medium tracking-[0.2px] whitespace-nowrap">
            消息
          </span>
        </button>

        <button
          type="button"
          onClick={onNavigateMyAdoptions}
          aria-current={activeTab === 'my-adoptions' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs min-h-[44px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-light-primary rounded-lg ${
            activeTab === 'my-adoptions'
              ? 'text-light-primary'
              : 'text-light-on-surface-variant hover:text-light-primary'
          }`}
        >
          <div className="relative">
            <span
              className={`material-symbols-outlined text-[22px] ${
                activeTab === 'my-adoptions' ? 'material-symbols-filled' : ''
              }`}
            >
              assignment_ind
            </span>
            {applicationCount > 0 && (
              <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-light-primary text-white font-mono text-[10px] leading-4 font-medium text-center tabular-nums">
                {applicationCount}
              </span>
            )}
          </div>
          <span className="font-label text-[11px] leading-4 font-medium tracking-[0.2px] whitespace-nowrap">
            我的领养
          </span>
        </button>
      </div>
    </nav>
  );
};
