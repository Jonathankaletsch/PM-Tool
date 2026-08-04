import { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useGetDashboardSummary, useListProjects } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function dateRange() {
  const now = new Date();
  return {
    startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10),
    endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10),
  };
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useMemo(dateRange, []);
  const projects = useListProjects();
  const summary = useGetDashboardSummary(params);

  const refresh = useCallback(async () => {
    await Promise.all([projects.refetch(), summary.refetch()]);
  }, [projects, summary]);

  const loading = projects.isLoading || summary.isLoading;
  const error = projects.error || summary.error;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={projects.data ?? []}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={projects.isRefetching || summary.isRefetching}
            onRefresh={refresh}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={[styles.logo, { backgroundColor: colors.primary }]}>
                <Feather name="activity" size={19} color={colors.primaryForeground} />
              </View>
              <View>
                <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>FLOWBOARD</Text>
                <Text style={[styles.title, { color: colors.foreground }]}>Good morning</Text>
              </View>
            </View>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Keep the team moving, wherever work happens.
            </Text>
            {summary.data && (
              <View style={styles.statsRow}>
                <Stat label="Open issues" value={summary.data.openIssues} colors={colors} />
                <Stat label="Active sprints" value={summary.data.activeSprints} colors={colors} />
                <Stat label="Team members" value={summary.data.teamMembers} colors={colors} />
              </View>
            )}
            <View style={styles.sectionHeading}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Projects</Text>
              <Text style={[styles.sectionMeta, { color: colors.mutedForeground }]}>
                {projects.data?.length ?? 0} total
              </Text>
            </View>
            {loading && (
              <View style={styles.loading}>
                <ActivityIndicator color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading workspace…</Text>
              </View>
            )}
            {error && !loading && (
              <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="wifi-off" size={18} color={colors.destructive} />
                <Text style={[styles.errorText, { color: colors.foreground }]}>Could not reach FlowBoard.</Text>
                <Pressable onPress={refresh} accessibilityRole="button" testID="retry-dashboard">
                  <Text style={[styles.retry, { color: colors.primary }]}>Retry</Text>
                </Pressable>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/project/[id]', params: { id: String(item.id) } })}
            style={({ pressed }) => [
              styles.projectCard,
              { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.78 : 1 },
            ]}
            accessibilityRole="button"
            testID={`project-${item.id}`}
          >
            <View style={[styles.projectMark, { backgroundColor: colors.accent }]}>
              <Text style={[styles.projectMarkText, { color: colors.primary }]}>{item.key.slice(0, 2)}</Text>
            </View>
            <View style={styles.projectBody}>
              <Text style={[styles.projectName, { color: colors.foreground }]} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.projectKey, { color: colors.mutedForeground }]}>{item.key} · {item.status}</Text>
            </View>
            <Feather name="chevron-right" size={19} color={colors.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && !error ? (
            <View style={[styles.empty, { borderColor: colors.border }]}>
              <Feather name="layers" size={24} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No projects yet</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Create a project from the web app to see it here.</Text>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function Stat({ label, value, colors }: { label: string; value: number; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={[styles.stat, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 10, letterSpacing: 2.2, fontFamily: 'Inter_700Bold' },
  title: { fontSize: 26, lineHeight: 31, fontFamily: 'Inter_700Bold', marginTop: 2 },
  subtitle: { fontSize: 14, lineHeight: 21, fontFamily: 'Inter_400Regular', marginTop: 14, maxWidth: 290 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 22 },
  stat: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 10 },
  statValue: { fontSize: 20, fontFamily: 'Inter_700Bold' },
  statLabel: { fontSize: 10, lineHeight: 14, marginTop: 4, fontFamily: 'Inter_500Medium' },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 30, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  sectionMeta: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 20 },
  loadingText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  errorCard: { borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  errorText: { flex: 1, fontSize: 13, fontFamily: 'Inter_500Medium' },
  retry: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  projectCard: { marginHorizontal: 20, marginBottom: 10, borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  projectMark: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  projectMarkText: { fontSize: 14, fontFamily: 'Inter_700Bold', letterSpacing: 0.5 },
  projectBody: { flex: 1, minWidth: 0 },
  projectName: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  projectKey: { fontSize: 12, marginTop: 5, fontFamily: 'Inter_400Regular', textTransform: 'capitalize' },
  empty: { marginTop: 4, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold', marginTop: 10 },
  emptyText: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5, fontFamily: 'Inter_400Regular' },
});