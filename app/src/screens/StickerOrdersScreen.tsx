import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getStickerOrders } from '../services/api';

const STATUS_MAP: Record<string, { label: string; bg: string; color: string }> = {
  pending: { label: '접수 대기', bg: '#fff3cd', color: '#856404' },
  confirmed: { label: '접수 완료', bg: '#d1ecf1', color: '#0c5460' },
  shipped: { label: '배송 중', bg: '#d4edda', color: '#155724' },
  delivered: { label: '배송 완료', bg: '#f0f0f0', color: '#666' },
};

const SIZE_LABELS: Record<string, string> = {
  small: '소형 5x5cm',
  medium: '중형 7x7cm',
  large: '대형 10x10cm',
};

export default function StickerOrdersScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [])
  );

  const loadOrders = async () => {
    try {
      const data = await getStickerOrders();
      setOrders(data.orders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };

  const renderOrder = ({ item }: { item: any }) => {
    const status = STATUS_MAP[item.status] || STATUS_MAP.pending;
    const isExpanded = expanded === item.id;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => setExpanded(isExpanded ? null : item.id)}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.orderId}>#{item.id}</Text>
            <Text style={styles.orderDate}>{formatDate(item.created_at)}</Text>
          </View>
          <View style={styles.cardRight}>
            <Text style={styles.orderPrice}>
              {item.total_price > 0 ? `$${(item.total_price / 100).toFixed(2)}` : '무료'}
            </Text>
            <View style={[styles.badge, { backgroundColor: status.bg }]}>
              <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.orderSummary}>
          태그 {item.total_stickers}장
          {item.free_stickers > 0 ? ` (무료 ${item.free_stickers}장 포함)` : ''}
        </Text>

        {isExpanded && (
          <View style={styles.detail}>
            <View style={styles.detailDivider} />
            {item.items?.map((it: any, idx: number) => (
              <View key={idx} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{it.qr_label}</Text>
                <Text style={styles.detailValue}>
                  {SIZE_LABELS[it.size] || it.size} / {it.quantity}장
                  {it.is_free ? ' (무료)' : ''}
                </Text>
              </View>
            ))}
            <View style={styles.detailDivider} />
            <Text style={styles.shippingTitle}>배송지</Text>
            <Text style={styles.shippingText}>
              {item.recipient_name} / {item.recipient_phone}
            </Text>
            <Text style={styles.shippingText}>
              [{item.zip_code}] {item.address} {item.address_detail || ''}
            </Text>
            {item.tracking_number && (
              <View style={styles.trackingRow}>
                <Text style={styles.trackingLabel}>운송장</Text>
                <Text style={styles.trackingNumber}>{item.tracking_number}</Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {orders.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>아직 주문 내역이 없습니다.</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderOrder}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16 },

  card: {
    backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
  },
  cardRight: { alignItems: 'flex-end', gap: 6 },
  orderId: { fontSize: 15, fontWeight: '700', color: '#1a1a1a' },
  orderDate: { fontSize: 12, color: '#999', marginTop: 2 },
  orderPrice: { fontSize: 15, fontWeight: '700', color: '#1a73e8' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  orderSummary: { fontSize: 13, color: '#666', marginTop: 10 },

  // Detail
  detail: { marginTop: 12 },
  detailDivider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 10 },
  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4,
  },
  detailLabel: { fontSize: 13, fontWeight: '600', color: '#1a1a1a' },
  detailValue: { fontSize: 13, color: '#666' },

  shippingTitle: { fontSize: 13, fontWeight: '600', color: '#999', marginBottom: 4 },
  shippingText: { fontSize: 13, color: '#444', lineHeight: 20 },

  trackingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10,
    backgroundColor: '#f7f7f8', padding: 10, borderRadius: 8,
  },
  trackingLabel: { fontSize: 12, fontWeight: '600', color: '#999' },
  trackingNumber: { fontSize: 13, fontWeight: '600', color: '#1a73e8' },

  // Empty
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#999' },
});
