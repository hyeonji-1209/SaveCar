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

export default function PaywallScreen() {
  const navigation = useNavigation();
  const { purchase, restore, currentPackage } = useSubscription();
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handlePurchase = async () => {
    setPurchasing(true);
    try {
      const success = await purchase();
      if (success) {
        Alert.alert('구독 완료', 'QRing 프리미엄이 활성화되었습니다!', [
          { text: '확인', onPress: () => navigation.goBack() },
        ]);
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
        Alert.alert('복원 완료', '구독이 복원되었습니다!', [
          { text: '확인', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('복원 실패', '활성화된 구독을 찾을 수 없습니다.');
      }
    } finally {
      setRestoring(false);
    }
  };

  const priceText = currentPackage?.product?.priceString || '$1.99';

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>QRing</Text>
        <Text style={styles.subtitle}>안심번호 QR 서비스</Text>

        <View style={styles.features}>
          <Text style={styles.featureItem}>QR 코드 생성 및 안심번호 연결</Text>
          <Text style={styles.featureItem}>전화 수신 시 실제 번호 비공개</Text>
          <Text style={styles.featureItem}>통화 이력 조회 및 메모</Text>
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
          구독은 {priceText}/월이며, 현재 기간 종료 24시간 전에{'\n'}
          해지하지 않으면 자동 갱신됩니다.{'\n'}
          구독 관리는 기기 설정 {'>'} 구독에서 가능합니다.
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
