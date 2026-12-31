import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService, AccountAccessStatus } from '../../services/firebase';
import { Colors } from '../../theme/colors';

interface OnboardingScreenProps {
  initialStatus?: AccountAccessStatus | null;
  onActivated: () => void;
  onSignOut: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  initialStatus,
  onActivated,
  onSignOut,
}) => {
  const [status, setStatus] = useState<AccountAccessStatus | null>(
    initialStatus || authService.getLastAccessStatus()
  );
  const [checking, setChecking] = useState(false);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      const res = await authService.checkAccountStatus();
      setStatus(res);
      if (res.isAllowed) {
        onActivated();
      }
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    await authService.signOut();
    onSignOut();
  };

  const isExpired = status?.reason === 'expired';
  const email = status?.email || authService.getCurrentUser()?.email || '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={[styles.badge, isExpired ? styles.badgeExpired : styles.badgeInactive]}>
            <Text style={[styles.badgeText, isExpired ? styles.badgeTextExpired : styles.badgeTextInactive]}>
              {isExpired ? 'SUBSCRIPTION EXPIRED' : 'PENDING ACTIVATION'}
            </Text>
          </View>

          <Text style={styles.title}>
            {isExpired ? 'Your Plan Has Expired' : 'Account Awaiting Activation'}
          </Text>
          <Text style={styles.subtitle}>
            {status?.message ||
              (isExpired
                ? 'Your workspace subscription has expired. Please contact your administrator to renew.'
                : 'Your account has been created and is waiting for admin approval.')}
          </Text>

          {!!email && (
            <View style={styles.infoBox}>
              <Text style={styles.infoLabel}>Signed in as</Text>
              <Text style={styles.infoValue}>{email}</Text>
              {status?.expiryDate ? (
                <>
                  <Text style={[styles.infoLabel, styles.infoLabelTop]}>Expiry Date</Text>
                  <Text style={styles.infoValue}>{status.expiryDate}</Text>
                </>
              ) : null}
            </View>
          )}

          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={handleCheckStatus}
            disabled={checking}>
            {checking ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Check Activation Status</Text>
            )}
          </TouchableOpacity>

          <View style={styles.contactRow}>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() =>
                Linking.openURL(
                  `https://wa.me/?text=${encodeURIComponent(
                    `Hi Admin, please activate my WACRM account (${email}).`
                  )}`
                )
              }>
              <Text style={styles.outlineBtnText}>WhatsApp Admin</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => Linking.openURL('https://autonext.doonext.app/onboarding')}>
              <Text style={styles.outlineBtnText}>Open Portal</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { flex: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 14,
  },
  badgeInactive: { backgroundColor: '#FEF3C7' },
  badgeExpired: { backgroundColor: '#FEE2E2' },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  badgeTextInactive: { color: '#92400E' },
  badgeTextExpired: { color: '#991B1B' },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#475569', lineHeight: 20, marginBottom: 18 },
  infoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  infoLabel: { fontSize: 11, color: '#64748B', fontWeight: '600', textTransform: 'uppercase' },
  infoLabelTop: { marginTop: 10 },
  infoValue: { fontSize: 14, color: '#0F172A', fontWeight: '600', marginTop: 2 },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  contactRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  outlineBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { color: '#334155', fontSize: 13, fontWeight: '600' },
  signOutBtn: { alignItems: 'center', paddingVertical: 8 },
  signOutText: { color: '#EF4444', fontSize: 14, fontWeight: '600' },
});
