import {
  Modal,
  Platform,
  Pressable,
  SectionList,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { TEST_USERS, type TestUser } from './testUsers';
import { GUTTER, useTheme } from './theme';

interface Props {
  visible: boolean;
  selected: TestUser;
  onSelect: (user: TestUser) => void;
  onClose: () => void;
}

const SECTIONS = TEST_USERS.map(({ store, users }) => ({
  title: store,
  data: users,
}));

export function TestUserPicker({
  visible,
  selected,
  onSelect,
  onClose,
}: Props) {
  const theme = useTheme();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <View style={styles.header}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: theme.text }]}
          >
            Choose a test user
          </Text>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={onClose}>
            <Text style={[styles.close, { color: theme.text }]}>Close</Text>
          </Pressable>
        </View>

        <SectionList
          sections={SECTIONS}
          keyExtractor={(user) => user.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          renderSectionHeader={({ section }) => (
            <Text style={[styles.store, { color: theme.secondary }]}>
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => {
            const isSelected = item.id === selected.id;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                onPress={() => onSelect(item)}
                style={({ pressed }) => [
                  styles.row,
                  { borderBottomColor: theme.line },
                  pressed && { backgroundColor: theme.blankTape },
                ]}
              >
                <Text
                  style={[
                    styles.name,
                    { color: theme.text },
                    isSelected && styles.nameSelected,
                  ]}
                >
                  {item.name}
                </Text>
                {isSelected && (
                  <Text style={[styles.check, { color: theme.text }]}>✓</Text>
                )}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    paddingVertical: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  close: {
    fontSize: 16,
    fontWeight: '600',
  },
  list: {
    paddingBottom: 56,
  },
  store: {
    fontSize: 14,
    paddingHorizontal: GUTTER,
    paddingTop: 24,
    paddingBottom: 4,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: GUTTER,
    paddingRight: GUTTER,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: {
    flex: 1,
    fontSize: 17,
  },
  nameSelected: {
    fontWeight: '600',
  },
  check: {
    fontSize: 18,
    marginLeft: 12,
  },
});
