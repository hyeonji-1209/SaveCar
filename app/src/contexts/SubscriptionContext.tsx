import React, { createContext, useContext, useState, useEffect } from 'react';
import Purchases, { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

const REVENUECAT_API_KEY = 'goog_YxDBTcqZszLrHRdsQwifbDrQWoI';
const ENTITLEMENT_ID = 'premium';

interface PurchaseResult {
  success: boolean;
  appUserId?: string;
}

interface SubscriptionContextType {
  isSubscribed: boolean;
  isLoading: boolean;
  currentPackage: PurchasesPackage | null;
  purchase: () => Promise<PurchaseResult>;
  restore: () => Promise<boolean>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  isSubscribed: false,
  isLoading: true,
  currentPackage: null,
  purchase: async () => ({ success: false }),
  restore: async () => false,
});

export const useSubscription = () => useContext(SubscriptionContext);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPackage, setCurrentPackage] = useState<PurchasesPackage | null>(null);

  useEffect(() => {
    initRevenueCat();
  }, []);

  const initRevenueCat = async () => {
    try {
      Purchases.configure({ apiKey: REVENUECAT_API_KEY });
      await checkSubscription();
      await loadOfferings();
    } catch (err) {
      console.error('RevenueCat init error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const checkSubscription = async () => {
    try {
      const customerInfo: CustomerInfo = await Purchases.getCustomerInfo();
      const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
      setIsSubscribed(!!entitlement);
    } catch (err) {
      console.error('Check subscription error:', err);
    }
  };

  const loadOfferings = async () => {
    try {
      const offerings = await Purchases.getOfferings();
      console.log('RevenueCat offerings:', JSON.stringify(offerings, null, 2));
      if (offerings.current) {
        console.log('Available packages:', offerings.current.availablePackages.map(
          (p) => `${p.packageType} - ${p.product?.priceString}`
        ));
        const monthly = offerings.current.availablePackages.find(
          (p) => p.packageType === 'MONTHLY'
        );
        setCurrentPackage(monthly || offerings.current.availablePackages[0] || null);
      } else {
        console.warn('No current offering found in RevenueCat');
      }
    } catch (err) {
      console.error('Load offerings error:', err);
    }
  };

  const purchase = async (): Promise<PurchaseResult> => {
    if (!currentPackage) {
      console.error('Purchase failed: currentPackage is null');
      throw new Error('NO_PACKAGE');
    }
    try {
      console.log('Attempting purchasePackage...');
      await Purchases.purchasePackage(currentPackage);
      console.log('purchasePackage succeeded');
      setIsSubscribed(true);
      const appUserId = await Purchases.getAppUserID();
      console.log('appUserId:', appUserId);
      return { success: true, appUserId };
    } catch (err: any) {
      console.log('Purchase catch - error code:', err.code, 'userCancelled:', err.userCancelled, 'message:', err.message);
      if (err.userCancelled) {
        return { success: false };
      }
      // 결제 에러 발생 시 (PRODUCT_ALREADY_OWNED 등), 재시도하며 구독 상태 확인
      // RevenueCat 반영 지연 대비 최대 3회 (1초 간격) 재시도
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (attempt > 0) {
            await new Promise(r => setTimeout(r, 1000));
          }
          const customerInfo = await Purchases.getCustomerInfo();
          console.log(`Post-error entitlements (attempt ${attempt + 1}):`, JSON.stringify(customerInfo.entitlements.active));
          if (customerInfo.entitlements.active[ENTITLEMENT_ID]) {
            setIsSubscribed(true);
            const appUserId = await Purchases.getAppUserID();
            return { success: true, appUserId };
          }
        } catch (innerErr) {
          console.error(`getCustomerInfo attempt ${attempt + 1} failed:`, innerErr);
        }
      }
      console.error('Purchase error (final):', err);
      return { success: false };
    }
  };

  const restore = async (): Promise<boolean> => {
    try {
      const customerInfo = await Purchases.restorePurchases();
      const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
      const subscribed = !!entitlement;
      setIsSubscribed(subscribed);
      return subscribed;
    } catch (err) {
      console.error('Restore error:', err);
      return false;
    }
  };

  return (
    <SubscriptionContext.Provider
      value={{ isSubscribed, isLoading, currentPackage, purchase, restore }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};
