import React from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';

export default function PrivacyPolicyScreen() {
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>개인정보처리방침</Text>
      <Text style={styles.date}>시행일: 2026년 3월 1일</Text>

      <Text style={styles.heading}>1. 수집하는 개인정보</Text>
      <Text style={styles.body}>
        QRing(이하 "서비스")는 다음의 개인정보를 수집합니다.{'\n'}
        - 휴대전화번호: 회원가입 및 전화 연결{'\n'}
        - 비밀번호: 계정 보안 (암호화 저장){'\n'}
        - 통화 기록: 발신 번호, 통화 시각{'\n'}
        - 사진: 사용자가 직접 업로드한 이미지{'\n'}
        - 배송 정보(태그 주문 시): 수령인 이름, 연락처, 우편번호, 주소
      </Text>

      <Text style={styles.heading}>2. 개인정보의 이용 목적</Text>
      <Text style={styles.body}>
        - 안심번호를 통한 전화 연결 서비스 제공{'\n'}
        - 통화 이력 조회 및 메모 기능{'\n'}
        - 스팸 발신자 차단 기능{'\n'}
        - 구독 관리 및 결제 처리{'\n'}
        - 태그 주문 처리 및 배송
      </Text>

      <Text style={styles.heading}>3. 개인정보의 보유 및 파기</Text>
      <Text style={styles.body}>
        - 통화 기록: 사용자가 설정한 보관 기간(6개월 또는 12개월)에 따라 자동 삭제{'\n'}
        - 계정 정보: 회원 탈퇴 시 즉시 파기{'\n'}
        - 업로드 이미지: 회원 탈퇴 시 즉시 삭제{'\n'}
        - 배송 정보: 배송 완료 후 3개월간 보관 후 파기
      </Text>

      <Text style={styles.heading}>4. 개인정보의 제3자 제공</Text>
      <Text style={styles.body}>
        - 전화 연결: Twilio Inc.에 최소한의 정보(가상번호, 발신번호) 전달{'\n'}
        - 결제 처리: RevenueCat Inc.를 통한 구독 결제 처리{'\n'}
        - 그 외 사용자의 개인정보를 제3자에게 제공하지 않습니다.
      </Text>

      <Text style={styles.heading}>5. 이용자의 권리</Text>
      <Text style={styles.body}>
        - 언제든지 앱 설정에서 계정 삭제(탈퇴) 가능{'\n'}
        - 통화 기록 및 메모 삭제 가능{'\n'}
        - 보관 기간 변경 가능
      </Text>

      <Text style={styles.heading}>6. 연락처</Text>
      <Text style={styles.body}>
        개인정보 관련 문의사항은 아래로 연락해 주세요.{'\n'}
        이메일: cubby9739@gmail.com
      </Text>

      <Text style={styles.footer}>
        본 방침은 2026년 3월 1일부터 적용됩니다.
      </Text>
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  title: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  date: { fontSize: 13, color: '#999', marginBottom: 24 },
  heading: { fontSize: 15, fontWeight: '700', color: '#1a1a1a', marginTop: 20, marginBottom: 8 },
  body: { fontSize: 14, color: '#444', lineHeight: 22 },
  footer: { fontSize: 13, color: '#999', marginTop: 32, marginBottom: 40, textAlign: 'center' },
});
