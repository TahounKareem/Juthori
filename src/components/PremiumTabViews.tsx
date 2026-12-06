import React from 'react';
import {
  AccountLegalType,
  AncestorCapsule,
  DashboardAccessCapabilities,
  DashboardTab,
  FreeLeadRadarSignal,
  LineageConnectionDecisionStatus,
  LineageSearchResult,
  NotificationItem,
} from '../types/juthori';
import { CustomerHomeOverview } from './CustomerHomeOverview';
import { InteractiveFamilyTreeBuilder } from './InteractiveFamilyTreeBuilder';
import { FamilyMemoryVaultView } from './FamilyMemoryVaultView';
import { MySiteStudioView } from './MySiteStudioView';
import { CommunityHubView } from './CommunityHubView';
import type { UpgradePromptRequest } from './UpgradeToPremiumModal';
import {
  CustomerCommunityPostData,
  CustomerSiteSettingsData,
} from '../services/firestoreService';
import type { LiveBillingSubscription } from '../services/billingService';

interface PremiumTabViewsProps {
  activeTab: DashboardTab;
  result: LineageSearchResult;
  accountType: AccountLegalType;
  caps: DashboardAccessCapabilities;
  onNavigateTab: (tab: DashboardTab) => void;
  onUnlockRoot5Usd: () => void;
  onUpgradeAnnualVip: () => void;
  onSignCharterAndEnableTree: () => void;
  onRequirePremiumAction?: (req: UpgradePromptRequest) => void;
  onSubscriptionActivated?: (
    subscription: LiveBillingSubscription,
    messageAr?: string
  ) => void;
  onLogActivity: (action: string, detail: string) => void;
  onSyncImmediateParents?: (fatherName: string, grandfatherName: string) => void;
  unlockedCapsules?: string[];
  unlockedAddonSourceIds?: string[];
  onRequestUnlockCapsule?: (capsule: AncestorCapsule) => void;
  onRequestUnlockAllCapsulesBundle?: () => void;
  walletBalance?: number;
  extraTreeCapacity?: number;
  extraVaultCapacity?: number;
  ambassadorFreeMonths?: number;
  ambassadorCapacityBonus?: number;
  freeLeadRadarSignal?: FreeLeadRadarSignal | null;
  lineageResearchStatus?: LineageConnectionDecisionStatus;
  lineageResearchStatusNote?: string;
  onPurchaseExtraTreeCapacity?: (
    extraSlots: number,
    priceUsd: number
  ) => Promise<{
    ok: boolean;
    shortfallUsd?: number;
    balanceAfter?: number;
    errorMessage?: string;
  }>;
  userAvatarUrl?: string;
  userId?: string;
  userEmail?: string;
  userPhone?: string;
  dashboardNotifications?: NotificationItem[];
  onOpenWalletDrawer?: () => void;
  onOpenNotificationsDrawer?: () => void;
  onOpenFullResearchTickets?: () => void;
  onAdoptResolvedLineage?: (enrichedResult: LineageSearchResult) => void;
  onTicketsStatusChange?: (status: {
    hasAnyTicket: boolean;
    hasResearcherReplyWaiting: boolean;
  }) => void;
  initialSiteSettings?: CustomerSiteSettingsData;
  onSaveSiteSettings?: (settings: CustomerSiteSettingsData) => void;
  initialCommunityPosts?: CustomerCommunityPostData[];
  onSaveCommunityPosts?: (posts: CustomerCommunityPostData[]) => void;
  emailVerified?: boolean;
  onOpenEmailVerification?: () => void;
  initialVaultPersonFilterId?: string | null;
  onConsumeVaultPersonFilterId?: () => void;
  onOpenVaultForPerson?: (personId: string) => void;
  onRequestReferenceCorrectionTicket?: (
    personName: string,
    referenceRank?: string
  ) => void;
  blockedUserIds?: string[];
  onBlockCommunityUser?: (targetUserId: string, targetUserName: string) => void;
}

export const PremiumTabViews: React.FC<PremiumTabViewsProps> = ({
  activeTab,
  result,
  accountType,
  caps,
  onNavigateTab,
  onUnlockRoot5Usd,
  onUpgradeAnnualVip,
  onSignCharterAndEnableTree,
  onRequirePremiumAction,
  onSubscriptionActivated,
  onLogActivity,
  onSyncImmediateParents,
  unlockedCapsules = [],
  unlockedAddonSourceIds = [],
  onRequestUnlockCapsule,
  onRequestUnlockAllCapsulesBundle,
  walletBalance = 0,
  extraTreeCapacity = 0,
  extraVaultCapacity = 0,
  ambassadorFreeMonths = 0,
  ambassadorCapacityBonus = 0,
  freeLeadRadarSignal = null,
  lineageResearchStatus,
  lineageResearchStatusNote,
  onPurchaseExtraTreeCapacity,
  userAvatarUrl,
  userId,
  userEmail = '',
  userPhone = '',
  dashboardNotifications = [],
  onOpenWalletDrawer = () => {},
  onOpenNotificationsDrawer = () => {},
  onOpenFullResearchTickets = () => {},
  onAdoptResolvedLineage,
  onTicketsStatusChange,
  initialSiteSettings,
  onSaveSiteSettings,
  emailVerified = true,
  onOpenEmailVerification,
  initialVaultPersonFilterId = null,
  onConsumeVaultPersonFilterId,
  onOpenVaultForPerson,
  onRequestReferenceCorrectionTicket,
  blockedUserIds = [],
  onBlockCommunityUser,
}) => {
  const [openTreeSettingsOnMount, setOpenTreeSettingsOnMount] =
    React.useState(false);

  if (activeTab === DashboardTab.Home) {
    return (
      <CustomerHomeOverview
        result={result}
        accountType={accountType}
        caps={caps}
        walletBalance={walletBalance}
        extraTreeCapacity={extraTreeCapacity}
        extraVaultCapacity={extraVaultCapacity}
        ambassadorFreeMonths={ambassadorFreeMonths}
        ambassadorCapacityBonus={ambassadorCapacityBonus}
        freeLeadRadarSignal={freeLeadRadarSignal}
        lineageResearchStatus={lineageResearchStatus}
        lineageResearchStatusNote={lineageResearchStatusNote}
        unlockedCapsules={unlockedCapsules}
        unlockedAddonSourceIds={unlockedAddonSourceIds}
        userId={userId}
        userEmail={userEmail}
        userPhone={userPhone}
        siteSettings={initialSiteSettings}
        dashboardNotifications={dashboardNotifications}
        onNavigateTab={onNavigateTab}
        onOpenWalletDrawer={onOpenWalletDrawer}
        onOpenNotificationsDrawer={onOpenNotificationsDrawer}
        onUnlockRoot5Usd={onUnlockRoot5Usd}
        onUpgradeAnnualVip={onUpgradeAnnualVip}
        onSignCharterAndEnableTree={onSignCharterAndEnableTree}
        onLogActivity={onLogActivity}
        onAdoptResolvedLineage={onAdoptResolvedLineage}
        onOpenFullResearchTickets={onOpenFullResearchTickets}
        onTicketsStatusChange={onTicketsStatusChange}
      />
    );
  }

  if (activeTab === DashboardTab.MyTree) {
    return (
      <InteractiveFamilyTreeBuilder
        result={result}
        accountType={accountType}
        caps={caps}
        onUnlockRoot5Usd={onUnlockRoot5Usd}
        onUpgradeAnnualVip={onUpgradeAnnualVip}
        onSignCharterAndEnableTree={onSignCharterAndEnableTree}
        onRequirePremiumAction={onRequirePremiumAction}
        onSubscriptionActivated={onSubscriptionActivated}
        onLogActivity={onLogActivity}
        onSyncImmediateParents={onSyncImmediateParents}
        unlockedCapsules={unlockedCapsules}
        onRequestUnlockCapsule={onRequestUnlockCapsule}
        onRequestUnlockAllCapsulesBundle={onRequestUnlockAllCapsulesBundle}
        walletBalance={walletBalance}
        extraTreeCapacity={extraTreeCapacity}
        onPurchaseExtraTreeCapacity={onPurchaseExtraTreeCapacity}
        onOpenWalletDrawer={onOpenWalletDrawer}
        userAvatarUrl={userAvatarUrl}
        userId={userId}
        userEmail={userEmail}
        onOpenVaultForPerson={onOpenVaultForPerson}
        onRequestReferenceCorrectionTicket={onRequestReferenceCorrectionTicket}
        initialOpenSettings={openTreeSettingsOnMount}
        onConsumeInitialOpenSettings={() => setOpenTreeSettingsOnMount(false)}
      />
    );
  }

  if (activeTab === DashboardTab.MyVault) {
    return (
      <FamilyMemoryVaultView
        result={result}
        accountType={accountType}
        caps={caps}
        extraVaultCapacity={extraVaultCapacity}
        userId={userId}
        userEmail={userEmail}
        userAvatarUrl={userAvatarUrl}
        initialSelectedPersonId={initialVaultPersonFilterId}
        onConsumeSelectedPersonId={onConsumeVaultPersonFilterId}
        onLogActivity={onLogActivity}
        onNavigateTab={onNavigateTab}
        onUnlockRoot5Usd={onUnlockRoot5Usd}
        onUpgradeAnnualVip={onUpgradeAnnualVip}
        onSignCharterAndEnableTree={onSignCharterAndEnableTree}
        onRequirePremiumAction={onRequirePremiumAction}
      />
    );
  }

  if (activeTab === DashboardTab.MySite) {
    return (
      <MySiteStudioView
        result={result}
        accountType={accountType}
        caps={caps}
        unlockedCapsules={unlockedCapsules}
        userId={userId}
        userEmail={userEmail}
        emailVerified={emailVerified}
        initialSiteSettings={initialSiteSettings}
        onSaveSiteSettings={onSaveSiteSettings}
        onUpgradeAnnualVip={onUpgradeAnnualVip}
        onSignCharterAndEnableTree={onSignCharterAndEnableTree}
        onRequirePremiumAction={onRequirePremiumAction}
        onOpenEmailVerification={onOpenEmailVerification}
        onOpenTreeSettings={() => {
          setOpenTreeSettingsOnMount(true);
          onNavigateTab(DashboardTab.MyTree);
        }}
        onNavigateToMyTree={() => onNavigateTab(DashboardTab.MyTree)}
        onLogActivity={onLogActivity}
      />
    );
  }

  return (
    <CommunityHubView
      result={result}
      accountType={accountType}
      caps={caps}
      userId={userId}
      userEmail={userEmail}
      publishedSiteSlug={initialSiteSettings?.siteSubdomain}
      blockedUserIds={blockedUserIds}
      onBlockUser={(targetUid, targetName) =>
        onBlockCommunityUser?.(targetUid, targetName)
      }
      onNavigateTab={onNavigateTab}
      onSignCharterAndEnableTree={onSignCharterAndEnableTree}
      onRequirePremiumAction={onRequirePremiumAction}
      onLogActivity={onLogActivity}
    />
  );
};
