import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useGetIssue, useUpdateIssue } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const statuses = ['To Do', 'In Progress', 'In Review', 'Done'] as const;
type Status = (typeof statuses)[number];

export default function IssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const issue = useGetIssue(issueId);
  const [saving, setSaving] = useState(false);
  const update = useUpdateIssue();

  const changeStatus = async (status: Status) => {
    if (!issue.data || issue.data.status === status) return;
    setSaving(true);
    try {
      await update.mutateAsync({ issueId, data: { status } });
      await issue.refetch();
    } catch {
      Alert.alert('Update failed', 'The issue status could not be updated. Try again.');
    } finally {
      setSaving(false);
    }
  };

  if (issue.isLoading) {
    return <View style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.primary} /></View>;
  }
  if (issue.error || !issue.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Feather name="alert-circle" size={26} color={colors.destructive} />
        <Text style={[styles.errorTitle, { color: colors.foreground }]}>Issue unavailable</Text>
        <Pressable onPress={() => issue.refetch()}><Text style={[styles.retry, { color: colors.primary }]}>Retry</Text></Pressable>
      </View>
    );
  }

  const item = issue.data;
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" testID="back-issue">
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Issue</Text>
        </Pressable>
        <Text style={[styles.issueKey, { color: colors.mutedForeground }]}>{item.issueKey ?? `ISSUE-${item.id}`}</Text>
        <Text style={[styles.title, { color: colors.foreground }]}>{item.title}</Text>
        <Text style={[styles.description, { color: colors.mutedForeground }]}>{item.description || 'No description added.'}</Text>

        <Text style={[styles.label, { color: colors.mutedForeground }]}>STATUS</Text>
        <View style={styles.statusGrid}>
          {statuses.map((status) => {
            const selected = item.status === status;
            return (
              <Pressable
                key={status}
                onPress={() => changeStatus(status)}
                disabled={saving}
                style={({ pressed }) => [
                  styles.statusButton,
                  { backgroundColor: selected ? colors.accent : colors.card, borderColor: selected ? colors.primary : colors.border, opacity: pressed || saving ? 0.65 : 1 },
                ]}
                accessibilityRole="button"
                testID={`status-${status.replaceAll(' ', '-').toLowerCase()}`}
              >
                <View style={[styles.statusDot, { backgroundColor: status === 'Done' ? '#63db9b' : status === 'In Progress' ? colors.primary : colors.mutedForeground }]} />
                <Text style={[styles.statusText, { color: selected ? colors.accentForeground : colors.foreground }]}>{status}</Text>
              </Pressable>
            );
          })}
        </View>
        {saving && <Text style={[styles.saving, { color: colors.mutedForeground }]}>Saving status…</Text>}

        <View style={styles.detailGrid}>
          <Detail label="Type" value={item.type} colors={colors} />
          <Detail label="Story points" value={item.storyPoints == null ? '—' : String(item.storyPoints)} colors={colors} />
          <Detail label="Start date" value={item.targetStart || 'Not scheduled'} colors={colors} />
          <Detail label="End date" value={item.targetEnd || 'Not scheduled'} colors={colors} />
        </View>
      </View>
    </ScrollView>
  );
}

function Detail({ label, value, colors }: { label: string; value: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={[styles.detail, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container: { paddingHorizontal: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, alignSelf: 'flex-start', marginBottom: 30 },
  backText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  issueKey: { fontSize: 11, letterSpacing: 1, fontFamily: 'Inter_700Bold' },
  title: { fontSize: 28, lineHeight: 34, fontFamily: 'Inter_700Bold', marginTop: 10 },
  description: { fontSize: 14, lineHeight: 21, fontFamily: 'Inter_400Regular', marginTop: 14 },
  label: { fontSize: 10, letterSpacing: 1.6, fontFamily: 'Inter_700Bold', marginTop: 30, marginBottom: 10 },
  statusGrid: { gap: 8 },
  statusButton: { borderWidth: 1, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  statusDot: { width: 7, height: 7, borderRadius: 7 },
  statusText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  saving: { fontSize: 12, marginTop: 10, fontFamily: 'Inter_400Regular' },
  detailGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 28 },
  detail: { width: '48%', borderWidth: 1, borderRadius: 14, padding: 13 },
  detailLabel: { fontSize: 10, fontFamily: 'Inter_500Medium' },
  detailValue: { fontSize: 13, fontFamily: 'Inter_600SemiBold', marginTop: 6 },
  errorTitle: { fontSize: 17, fontFamily: 'Inter_600SemiBold' },
  retry: { fontSize: 13, fontFamily: 'Inter_700Bold' },
});