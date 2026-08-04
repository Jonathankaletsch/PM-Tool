import { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useListIssues, useListProjects } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const statusColors = {
  'To Do': '#96969f',
  'In Progress': '#19d3e6',
  'In Review': '#c084fc',
  Done: '#63db9b',
} as const;

export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const projectId = Number(id);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const projects = useListProjects();
  const issues = useListIssues(projectId);
  const project = projects.data?.find((item) => item.id === projectId);

  const refresh = useCallback(async () => {
    await Promise.all([projects.refetch(), issues.refetch()]);
  }, [projects, issues]);

  const done = issues.data?.filter((issue) => issue.status === 'Done').length ?? 0;
  const total = issues.data?.length ?? 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={issues.data ?? []}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={issues.isRefetching} onRefresh={refresh} tintColor={colors.primary} />}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }}
        ListHeaderComponent={
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" testID="back-project">
              <Feather name="arrow-left" size={20} color={colors.foreground} />
              <Text style={[styles.backText, { color: colors.foreground }]}>Projects</Text>
            </Pressable>
            <View style={styles.titleRow}>
              <View style={[styles.projectMark, { backgroundColor: colors.accent }]}>
                <Text style={[styles.projectMarkText, { color: colors.primary }]}>{project?.key?.slice(0, 2) ?? 'PR'}</Text>
              </View>
              <View style={styles.titleBody}>
                <Text style={[styles.title, { color: colors.foreground }]}>{project?.name ?? 'Project'}</Text>
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{project?.key ?? 'Loading project'} · {done}/{total} complete</Text>
              </View>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
              <View style={[styles.progress, { backgroundColor: colors.primary, width: `${total ? (done / total) * 100 : 0}%` }]} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Issues</Text>
            {issues.isLoading && <ActivityIndicator color={colors.primary} style={styles.loader} />}
            {issues.error && (
              <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.errorText, { color: colors.foreground }]}>Could not load issues.</Text>
                <Pressable onPress={refresh}><Text style={[styles.retry, { color: colors.primary }]}>Retry</Text></Pressable>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/issue/[id]', params: { id: String(item.id) } })}
            style={({ pressed }) => [styles.issueCard, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.78 : 1 }]}
            accessibilityRole="button"
            testID={`issue-${item.id}`}
          >
            <View style={[styles.statusDot, { backgroundColor: statusColors[item.status] ?? colors.primary }]} />
            <View style={styles.issueBody}>
              <Text style={[styles.issueKey, { color: colors.mutedForeground }]}>{item.issueKey ?? `ISSUE-${item.id}`}</Text>
              <Text style={[styles.issueTitle, { color: colors.foreground }]} numberOfLines={2}>{item.title}</Text>
              <Text style={[styles.issueMeta, { color: colors.mutedForeground }]}>{item.status}{item.assignee ? ` · ${item.assignee.name}` : ''}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={!issues.isLoading && !issues.error ? <Text style={[styles.empty, { color: colors.mutedForeground }]}>No issues in this project.</Text> : null}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  projectMark: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  projectMarkText: { fontSize: 17, fontFamily: 'Inter_700Bold' },
  titleBody: { flex: 1 },
  title: { fontSize: 24, fontFamily: 'Inter_700Bold' },
  subtitle: { fontSize: 12, marginTop: 5, fontFamily: 'Inter_400Regular' },
  progressTrack: { height: 6, borderRadius: 6, overflow: 'hidden', marginTop: 22 },
  progress: { height: 6, borderRadius: 6 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', marginTop: 30, marginBottom: 12 },
  loader: { paddingVertical: 20 },
  issueCard: { marginHorizontal: 20, marginBottom: 10, borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  statusDot: { width: 8, height: 8, borderRadius: 8, marginTop: 6 },
  issueBody: { flex: 1, minWidth: 0 },
  issueKey: { fontSize: 10, letterSpacing: 0.8, fontFamily: 'Inter_700Bold' },
  issueTitle: { fontSize: 14, lineHeight: 20, marginTop: 5, fontFamily: 'Inter_600SemiBold' },
  issueMeta: { fontSize: 11, marginTop: 8, fontFamily: 'Inter_400Regular' },
  errorCard: { borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: 'row', justifyContent: 'space-between' },
  errorText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  retry: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  empty: { textAlign: 'center', padding: 30, fontSize: 13, fontFamily: 'Inter_400Regular' },
});