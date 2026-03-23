import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSubscription } from '../contexts/SubscriptionContext';
import { createQR } from '../services/api';

export default function PaywallScreen() {
  const navigation = useNavigation<any>();
  const { purchase, restore, currentPackage, isSubscribed } = useSubscription();
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleCreateQROnly = async () => {
    setPurchasing(true);
    try {
      const Purchases = (await import('react-native-purchases')).default;
      const appUserId = await Purchases.getAppUserID();
      await createQR(undefined, appUserId);
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('QR 생성 실패', err.message || '알 수 없는 오류');
    } finally {
      setPurchasing(false);
    }
  };

  const handlePurchase = async () => {
    if (isSubscribed) {
      await handleCreateQROnly();
      return;
    }

    setPurchasing(true);
    try {
      const result = await purchase();
      if (result.success) {
        try {
          await createQR(undefined, result.appUserId);
        } catch (err: any) {
          Alert.alert('QR 생성 실패', err.message || '알 수 없는 오류');
        }
        navigation.goBack();
      } else {
        Alert.alert('구독 실패', '구독 처리에 실패했습니다. 이미 구독 중이라면 "구매 내역 복원"을 시도해주세요.');
      }
    } catch (err: any) {
      if (err.message === 'NO_PACKAGE') {
        Alert.alert('오류', '구독 상품을 불러올 수 없습니다. 잠시 후 다시 시도해주세요.');
      } else {
        Alert.alert('오류', err.message || '알 수 없는 오류가 발생했습니다.');
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const success = await restore();
      if (success) {
        try {
          const Purchases = (await import('react-native-purchases')).default;
          const appUserId = await Purchases.getAppUserID();
          await createQR(undefined, appUserId);
        } catch (err: any) {
          // QR creation failed but subscription restored - still navigate
          console.warn('QR creation after restore failed:', err.message);
        }
        navigation.goBack();
      } else {
        Alert.alert('복원 실패', '활성화된 구독을 찾을 수 없습니다.');
      }
    } finally {
      setRestoring(false);
    }
  };

  const priceText = currentPackage?.product?.priceString || '₩3,500';

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>QRing 구독</Text>
        <Text style={styles.subtitle}>내 번호 노출 없이 안전하게 연락받으세요</Text>

        <View style={styles.features}>
          <Text style={styles.featureItem}>QR 코드 최대 3개 생성</Text>
          <Text style={styles.featureItem}>QR 스캔으로 바로 통화 연결</Text>
          <Text style={styles.featureItem}>안심번호 전용 태그 1개 증정</Text>
          <Text style={styles.featureItem}>통화 이력 조회 및 녹음</Text>
          <Text style={styles.featureItem}>스팸 발신자 차단</Text>
        </View>

        <View style={styles.priceBox}>
          <Text style={styles.price}>{priceText}</Text>
          <Text style={styles.period}>/월</Text>
        </View>
      </View>

      <View style={styles.bottom}>
        <TouchableOpacity
          style={[styles.purchaseButton, purchasing && styles.buttonDisabled]}
          onPress={handlePurchase}
          disabled={purchasing || restoring}
          activeOpacity={0.8}
        >
          {purchasing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.purchaseText}>구독 시작하기</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.restoreButton}
          onPress={handleRestore}
          disabled={purchasing || restoring}
          activeOpacity={0.6}
        >
          <Text style={styles.restoreText}>
            {restoring ? '복원 중...' : '구매 내역 복원'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.terms}>
          {priceText}/월 정기결제이며, 현재 기간 종료{'\n'}
          24시간 전에 해지하지 않으면 자동 갱신됩니다.{'\n'}
          결제 해지는 {Platform.OS === 'ios' ? '설정 > 구독' : 'Play Store > 구독'}에서 가능합니다.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', justifyContent: 'space-between' },

  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  title: { fontSize: 28, fontWeight: '800', color: '#1a1a1a' },
  subtitle: { fontSize: 15, color: '#888', marginTop: 6, marginBottom: 36 },

  features: { width: '100%', marginBottom: 36 },
  featureItem: {
    fontSize: 15, color: '#444', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },

  priceBox: { flexDirection: 'row', alignItems: 'baseline' },
  price: { fontSize: 36, fontWeight: '800', color: '#1a73e8' },
  period: { fontSize: 16, color: '#888', marginLeft: 2 },

  bottom: { padding: 20, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },

  purchaseButton: {
    backgroundColor: '#1a73e8', borderRadius: 12, paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.6 },
  purchaseText: { color: '#fff', fontSize: 17, fontWeight: '700' },

  restoreButton: { alignItems: 'center', paddingVertical: 14 },
  restoreText: { color: '#1a73e8', fontSize: 14, fontWeight: '600' },

  terms: {
    fontSize: 11, color: '#bbb', textAlign: 'center', lineHeight: 17,
  },
});
